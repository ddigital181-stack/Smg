/**
 * Automatisation des dépôts (collecte) et des retraits (payout).
 *
 * Règles de sécurité appliquées :
 *  - Aucun crédit de portefeuille sans événement fournisseur authentifié
 *    (webhook signé HMAC ou interrogation de statut côté serveur).
 *  - Toute opération est idempotente : un webhook rejoué, une double
 *    notification ou un double clic ne peut pas créditer deux fois.
 *  - Les statuts terminaux (approved / paid / rejected) sont figés.
 *  - Si le fournisseur est absent ou en erreur, la demande reste
 *    enregistrée en attente pour validation manuelle : rien n'est perdu.
 */
import { get, insert, run, tx } from '../db.mjs';
import { PAYMENT_CONFIG, isLive, mode } from './config.mjs';
import { fetchTransaction, initiateCollection, initiatePayout, mapStatus, readTransaction } from './client.mjs';

function nowIso() {
  return new Date().toISOString();
}

function paymentError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

/** Import différé : évite un cycle de modules avec engine.mjs. */
function engineHooks() {
  return import('../engine.mjs');
}

export function publicConfig() {
  return {
    provider: PAYMENT_CONFIG.provider,
    mode: mode(),
    live: isLive(),
    currency: PAYMENT_CONFIG.currency,
    webhookConfigured: Boolean(PAYMENT_CONFIG.webhookSecret),
    autoPayout: PAYMENT_CONFIG.autoPayout,
    methods: ['orange_money', 'moov_money', 'wave', 'virement'],
  };
}

function recordEvent({ eventId, reference, kind, status, payload }) {
  const key = eventId || `${kind}:${reference}:${status}`;
  const existing = get('SELECT id FROM payment_events WHERE event_id = ?', [key]);
  if (existing) return false;
  try {
    insert(
      'INSERT INTO payment_events (provider, event_id, reference, kind, status, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [PAYMENT_CONFIG.provider, key, reference || null, kind || null, status || null, JSON.stringify(payload || {}).slice(0, 4000), nowIso()],
    );
  } catch {
    return false;
  }
  return true;
}

async function completeDeposit(deposit) {
  const current = get('SELECT * FROM deposits WHERE id = ?', [deposit.id]);
  if (!current) return { changed: false, status: null };
  if (current.status === 'approved' || current.status === 'rejected') return { changed: false, status: current.status };

  const stamp = nowIso();
  const { ensureWallet, logActivity, notify } = await engineHooks();
  tx(() => {
    ensureWallet(current.user_id);
    run('UPDATE wallets SET balance = balance + ?, total_deposited = total_deposited + ?, updated_at = ? WHERE user_id = ?', [
      current.amount,
      current.amount,
      stamp,
      current.user_id,
    ]);
    run("UPDATE deposits SET status = 'approved', provider_status = 'completed', synced_at = ?, note = ? WHERE id = ?", [
      stamp,
      'Paiement confirmé par AlphaPay',
      current.id,
    ]);
    run("UPDATE transactions SET status = 'completed', simulated = 0, metadata = ? WHERE reference = ?", [
      JSON.stringify({ provider: PAYMENT_CONFIG.provider, providerRef: current.provider_ref || null, mode: 'live' }),
      current.reference,
    ]);
    logActivity(current.user_id, 'deposit', 'Recharge confirmée', `Recharge de ${current.amount} FCFA confirmée par AlphaPay`, current.amount);
    notify(current.user_id, 'Recharge créditée', `Votre recharge de ${current.amount} FCFA a été confirmée et créditée sur votre portefeuille.`, 'deposit');
  });
  return { changed: true, status: 'approved' };
}

async function failDeposit(deposit, reason) {
  const current = get('SELECT * FROM deposits WHERE id = ?', [deposit.id]);
  if (!current) return { changed: false, status: null };
  if (current.status === 'approved' || current.status === 'rejected') return { changed: false, status: current.status };

  const stamp = nowIso();
  const { logActivity, notify } = await engineHooks();
  tx(() => {
    run("UPDATE deposits SET status = 'rejected', provider_status = 'failed', synced_at = ?, note = ? WHERE id = ?", [
      stamp,
      String(reason || 'Paiement refusé par AlphaPay').slice(0, 200),
      current.id,
    ]);
    run("UPDATE transactions SET status = 'rejected' WHERE reference = ?", [current.reference]);
    logActivity(current.user_id, 'deposit', 'Recharge échouée', `Recharge de ${current.amount} FCFA refusée par le fournisseur`, 0);
    notify(current.user_id, 'Recharge échouée', `Votre recharge de ${current.amount} FCFA n’a pas abouti. Aucun montant n’a été débité.`, 'deposit');
  });
  return { changed: true, status: 'rejected' };
}

async function completeWithdrawal(withdrawal) {
  const current = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawal.id]);
  if (!current) return { changed: false, status: null };
  if (current.status === 'paid' || current.status === 'rejected') return { changed: false, status: current.status };

  const stamp = nowIso();
  const { logActivity, notify } = await engineHooks();
  tx(() => {
    run('UPDATE wallets SET total_withdrawn = total_withdrawn + ?, updated_at = ? WHERE user_id = ?', [
      current.amount,
      stamp,
      current.user_id,
    ]);
    run("UPDATE withdrawals SET status = 'paid', provider_status = 'completed', synced_at = ?, note = ? WHERE id = ?", [
      stamp,
      'Virement exécuté par AlphaPay',
      current.id,
    ]);
    run("UPDATE transactions SET status = 'completed', simulated = 0, metadata = ? WHERE reference = ?", [
      JSON.stringify({ provider: PAYMENT_CONFIG.provider, providerRef: current.provider_ref || null, mode: 'live' }),
      current.reference,
    ]);
    logActivity(current.user_id, 'withdrawal', 'Retrait payé', `Retrait de ${current.amount} FCFA exécuté par AlphaPay`, -current.amount);
    notify(current.user_id, 'Retrait payé', `Votre retrait de ${current.amount} FCFA a été versé sur votre portefeuille mobile.`, 'withdrawal');
  });
  return { changed: true, status: 'paid' };
}

async function failWithdrawal(withdrawal, reason) {
  const current = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawal.id]);
  if (!current) return { changed: false, status: null };
  if (current.status === 'paid' || current.status === 'rejected') return { changed: false, status: current.status };

  const stamp = nowIso();
  const { ensureWallet, logActivity, notify } = await engineHooks();
  tx(() => {
    ensureWallet(current.user_id);
    run('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?', [current.amount, stamp, current.user_id]);
    run("UPDATE withdrawals SET status = 'rejected', provider_status = 'failed', synced_at = ?, note = ? WHERE id = ?", [
      stamp,
      String(reason || 'Virement refusé par AlphaPay').slice(0, 200),
      current.id,
    ]);
    run("UPDATE transactions SET status = 'rejected' WHERE reference = ?", [current.reference]);
    logActivity(current.user_id, 'withdrawal', 'Retrait échoué', `Montant de ${current.amount} FCFA recrédité après échec du virement`, current.amount);
    notify(current.user_id, 'Retrait échoué', `Votre retrait de ${current.amount} FCFA n’a pas abouti. Le montant a été recrédité.`, 'withdrawal');
  });
  return { changed: true, status: 'rejected' };
}

/** Enregistre l'état fournisseur sans changer le statut métier. */
function touchDeposit(depositId, providerRef, providerStatus) {
  run('UPDATE deposits SET provider = ?, provider_ref = COALESCE(?, provider_ref), provider_status = ?, synced_at = ? WHERE id = ?', [
    PAYMENT_CONFIG.provider,
    providerRef || null,
    providerStatus || null,
    nowIso(),
    depositId,
  ]);
}

function touchWithdrawal(withdrawalId, providerRef, providerStatus) {
  run('UPDATE withdrawals SET provider = ?, provider_ref = COALESCE(?, provider_ref), provider_status = ?, synced_at = ? WHERE id = ?', [
    PAYMENT_CONFIG.provider,
    providerRef || null,
    providerStatus || null,
    nowIso(),
    withdrawalId,
  ]);
}

/** Déclenche la collecte mobile money d'une recharge enregistrée. */
export async function startDeposit(depositId) {
  const deposit = get('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!deposit) throw paymentError(404, 'Recharge introuvable.', 'NOT_FOUND');

  if (!isLive()) {
    run("UPDATE deposits SET provider = ?, provider_status = 'simulated', synced_at = ? WHERE id = ?", [
      PAYMENT_CONFIG.provider,
      nowIso(),
      deposit.id,
    ]);
    return { mode: 'simulated', status: deposit.status, paymentUrl: null, providerStatus: 'simulated' };
  }

  try {
    const payload = await initiateCollection({
      reference: deposit.reference,
      amount: deposit.amount,
      method: deposit.method,
      phone: deposit.phone,
    });
    const info = readTransaction(payload);

    if (info.status === 'completed') {
      touchDeposit(deposit.id, info.providerRef, 'completed');
      await completeDeposit(deposit);
      return { mode: 'live', status: 'approved', paymentUrl: info.paymentUrl, providerStatus: 'completed' };
    }
    if (info.status === 'failed') {
      touchDeposit(deposit.id, info.providerRef, 'failed');
      await failDeposit(deposit, info.message);
      return { mode: 'live', status: 'rejected', paymentUrl: null, providerStatus: 'failed' };
    }

    run(
      "UPDATE deposits SET status = 'processing', provider = ?, provider_ref = ?, provider_status = ?, payment_url = ?, note = ?, synced_at = ? WHERE id = ?",
      [
        PAYMENT_CONFIG.provider,
        info.providerRef,
        info.rawStatus || 'processing',
        info.paymentUrl,
        'Paiement initié via AlphaPay — confirmation en attente',
        nowIso(),
        deposit.id,
      ],
    );
    return {
      mode: 'live',
      status: 'processing',
      paymentUrl: info.paymentUrl,
      providerStatus: info.rawStatus || 'processing',
      providerRef: info.providerRef,
    };
  } catch (error) {
    run(
      "UPDATE deposits SET provider = ?, provider_status = 'error', provider_error = ?, note = ?, synced_at = ? WHERE id = ?",
      [
        PAYMENT_CONFIG.provider,
        String(error.message || 'Erreur fournisseur').slice(0, 300),
        'Fournisseur indisponible — demande conservée, validation manuelle requise',
        nowIso(),
        deposit.id,
      ],
    );
    return { mode: 'live', status: deposit.status, paymentUrl: null, providerStatus: 'error', error: error.message };
  }
}

/** Déclenche le payout d'un retrait déjà réservé sur le solde. */
export async function startPayout(withdrawalId) {
  const withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
  if (!withdrawal) throw paymentError(404, 'Retrait introuvable.', 'NOT_FOUND');

  if (!isLive() || !PAYMENT_CONFIG.autoPayout) {
    run("UPDATE withdrawals SET provider = ?, provider_status = 'simulated', synced_at = ? WHERE id = ?", [
      PAYMENT_CONFIG.provider,
      nowIso(),
      withdrawal.id,
    ]);
    return { mode: 'simulated', status: withdrawal.status, providerStatus: 'simulated' };
  }

  try {
    const payload = await initiatePayout({
      reference: withdrawal.reference,
      amount: withdrawal.amount,
      method: withdrawal.method,
      accountNumber: withdrawal.account_number,
      holderName: withdrawal.holder_name,
    });
    const info = readTransaction(payload);

    if (info.status === 'completed') {
      touchWithdrawal(withdrawal.id, info.providerRef, 'completed');
      await completeWithdrawal(withdrawal);
      return { mode: 'live', status: 'paid', providerStatus: 'completed' };
    }
    if (info.status === 'failed') {
      touchWithdrawal(withdrawal.id, info.providerRef, 'failed');
      await failWithdrawal(withdrawal, info.message);
      return { mode: 'live', status: 'rejected', providerStatus: 'failed' };
    }

    run("UPDATE withdrawals SET status = 'processing', provider = ?, provider_ref = ?, provider_status = ?, note = ?, synced_at = ? WHERE id = ?", [
      PAYMENT_CONFIG.provider,
      info.providerRef,
      info.rawStatus || 'processing',
      'Virement transmis à AlphaPay — exécution en cours',
      nowIso(),
      withdrawal.id,
    ]);
    return { mode: 'live', status: 'processing', providerStatus: info.rawStatus || 'processing', providerRef: info.providerRef };
  } catch (error) {
    run(
      "UPDATE withdrawals SET provider = ?, provider_status = 'error', provider_error = ?, note = ?, synced_at = ? WHERE id = ?",
      [
        PAYMENT_CONFIG.provider,
        String(error.message || 'Erreur fournisseur').slice(0, 300),
        'Fournisseur indisponible — demande conservée, validation manuelle requise',
        nowIso(),
        withdrawal.id,
      ],
    );
    return { mode: 'live', status: withdrawal.status, providerStatus: 'error', error: error.message };
  }
}

/**
 * Applique un événement fournisseur normalisé (webhook ou synchronisation).
 * Retourne l'état résultant, sans jamais créditer deux fois.
 */
export async function applyEvent({ eventId, reference, providerRef, status, kind, payload }) {
  const normalized = mapStatus(status);
  const fresh = recordEvent({ eventId, reference, kind, status: normalized, payload });
  if (!fresh) return { duplicate: true, status: normalized, applied: false };

  const withdrawal = reference
    ? get('SELECT * FROM withdrawals WHERE reference = ? OR provider_ref = ?', [reference, providerRef || reference])
    : null;
  const deposit = reference
    ? get('SELECT * FROM deposits WHERE reference = ? OR provider_ref = ?', [reference, providerRef || reference])
    : null;

  const target = kind === 'withdrawal' ? withdrawal : kind === 'deposit' ? deposit : deposit || withdrawal;
  if (!target) return { status: normalized, applied: false, reason: 'not_found' };

  const isWithdrawal = Boolean(withdrawal && target.id === withdrawal.id);
  if (providerRef && !isWithdrawal) touchDeposit(target.id, providerRef, normalized);
  if (providerRef && isWithdrawal) touchWithdrawal(target.id, providerRef, normalized);

  if (normalized === 'completed') {
    const result = isWithdrawal ? await completeWithdrawal(target) : await completeDeposit(target);
    return { ...result, applied: result.changed, kind: isWithdrawal ? 'withdrawal' : 'deposit' };
  }
  if (normalized === 'failed') {
    const result = isWithdrawal ? await failWithdrawal(target, payload && payload.reason) : await failDeposit(target, payload && payload.reason);
    return { ...result, applied: result.changed, kind: isWithdrawal ? 'withdrawal' : 'deposit' };
  }

  const current = isWithdrawal
    ? get('SELECT status FROM withdrawals WHERE id = ?', [target.id])
    : get('SELECT status FROM deposits WHERE id = ?', [target.id]);
  return { status: current ? current.status : normalized, applied: false, kind: isWithdrawal ? 'withdrawal' : 'deposit' };
}

async function refresh(target, isWithdrawal) {
  if (!isLive()) {
    return { mode: 'simulated', status: target.status, providerStatus: target.provider_status || 'simulated' };
  }
  const reference = target.provider_ref || target.reference;
  try {
    const payload = await fetchTransaction(reference);
    const info = readTransaction(payload);
    const result = await applyEvent({
      reference: target.reference,
      providerRef: info.providerRef || target.provider_ref,
      status: info.status,
      kind: isWithdrawal ? 'withdrawal' : 'deposit',
      payload,
    });
    return {
      mode: 'live',
      status: result.status || target.status,
      providerStatus: info.rawStatus || info.status,
      applied: Boolean(result.applied),
      paymentUrl: info.paymentUrl || target.payment_url || null,
    };
  } catch (error) {
    return { mode: 'live', status: target.status, providerStatus: target.provider_status || 'error', error: error.message };
  }
}

export async function syncDeposit(depositId) {
  const deposit = get('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!deposit) throw paymentError(404, 'Recharge introuvable.', 'NOT_FOUND');
  return refresh(deposit, false);
}

export async function syncWithdrawal(withdrawalId) {
  const withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
  if (!withdrawal) throw paymentError(404, 'Retrait introuvable.', 'NOT_FOUND');
  return refresh(withdrawal, true);
}

/** Synchronisation par référence, strictement limitée au propriétaire. */
export async function syncByReference(userId, reference) {
  const deposit = get('SELECT * FROM deposits WHERE reference = ? AND user_id = ?', [reference, userId]);
  if (deposit) return { kind: 'deposit', ...(await refresh(deposit, false)) };
  const withdrawal = get('SELECT * FROM withdrawals WHERE reference = ? AND user_id = ?', [reference, userId]);
  if (withdrawal) return { kind: 'withdrawal', ...(await refresh(withdrawal, true)) };
  throw paymentError(404, 'Opération introuvable.', 'NOT_FOUND');
}
