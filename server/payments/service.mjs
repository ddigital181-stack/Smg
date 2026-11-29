/**
 * Orchestration des dépôts et retraits automatisés via AlphaPay.
 *
 * Principes :
 *  - La validation métier (montants, soldes, numéros, anti-doublon) reste
 *    dans engine.mjs : une seule source de vérité.
 *  - Le crédit/débit n'a lieu qu'après confirmation du fournisseur
 *    (webhook signé ou vérification de statut côté serveur).
 *  - Les transitions passent par reviewDeposit / reviewWithdrawal, qui sont
 *    déjà idempotentes (statut != pending → 409) : un webhook rejoué ne peut
 *    pas créditer deux fois.
 *  - Sans clé API, les demandes restent enregistrées et validées par un
 *    administrateur, et sont signalées comme non automatisées.
 */
import { get, run } from '../db.mjs';
import {
  ApiError,
  createDeposit,
  createWithdrawal,
  reviewDeposit,
  reviewWithdrawal,
} from '../engine.mjs';
import {
  PaymentProviderError,
  createPayment,
  createPayout,
  normalizeStatus,
  verifyPayment,
  verifyPayout,
} from './alphapay.mjs';
import { automatedMethods, paymentConfig } from './config.mjs';

/** Acteur technique pour les transitions déclenchées par le fournisseur. */
const SYSTEM_ACTOR = 0;

function stampNow() {
  return new Date().toISOString();
}

function depositByReference(reference) {
  return get('SELECT * FROM deposits WHERE reference = ?', [reference]);
}

function withdrawalByReference(reference) {
  return get('SELECT * FROM withdrawals WHERE reference = ?', [reference]);
}

function toApiError(error) {
  if (error instanceof PaymentProviderError) {
    const status = error.code === 'NOT_CONFIGURED' ? 503 : 502;
    return new ApiError(status, error.message, error.code);
  }
  return error;
}

function isAutomated(method) {
  return paymentConfig().automated && automatedMethods().includes(method);
}

/* ------------------------------------------------------------------ */
/* Dépôts (encaissement)                                               */
/* ------------------------------------------------------------------ */

export async function startDeposit(userId, input) {
  const created = createDeposit(userId, input);
  const row = depositByReference(created.reference);
  if (!row) throw new ApiError(500, 'Recharge introuvable après création.', 'INTERNAL');

  const config = paymentConfig();
  if (!isAutomated(row.method)) {
    run("UPDATE deposits SET provider = 'manual', provider_status = 'manual' WHERE id = ?", [row.id]);
    return {
      ...created,
      automated: false,
      mode: config.mode,
      message: 'Demande enregistrée — validation par un administrateur.',
    };
  }

  try {
    const payment = await createPayment({
      amount: row.amount,
      method: row.method,
      phone: row.phone,
      fullName: input.fullName || null,
      description: `Recharge ${row.reference}`,
      reference: row.reference,
    });

    run(
      "UPDATE deposits SET provider = 'alphapay', provider_ref = ?, provider_status = ?, payment_url = ?, synced_at = ? WHERE id = ?",
      [payment.providerId, String(payment.status || 'PENDING').toUpperCase(), payment.checkoutUrl, stampNow(), row.id],
    );

    return {
      reference: row.reference,
      amount: row.amount,
      status: 'pending',
      automated: true,
      mode: config.mode,
      providerStatus: payment.status,
      checkoutUrl: payment.checkoutUrl,
      instructions: payment.instructions,
      message: payment.message || 'Paiement initié — validez sur votre téléphone.',
    };
  } catch (error) {
    // Aucune demande fantôme : on annule proprement la recharge créée.
    try {
      reviewDeposit(SYSTEM_ACTOR, row.id, 'reject', `Initiation du paiement impossible : ${error.message}`);
    } catch {
      /* déjà traitée */
    }
    throw toApiError(error);
  }
}

function applyDepositStatus(row, providerStatus) {
  const normalized = normalizeStatus(providerStatus);
  run('UPDATE deposits SET provider_status = ?, synced_at = ? WHERE id = ?', [
    String(providerStatus || normalized).toUpperCase(),
    stampNow(),
    row.id,
  ]);

  if (normalized === 'success') {
    reviewDeposit(SYSTEM_ACTOR, row.id, 'approve', 'Paiement AlphaPay confirmé');
    return { status: 'approved', providerStatus };
  }
  if (normalized === 'failed' || normalized === 'cancelled' || normalized === 'refunded') {
    reviewDeposit(SYSTEM_ACTOR, row.id, 'reject', 'Paiement non abouti chez AlphaPay');
    return { status: 'rejected', providerStatus };
  }
  return { status: 'pending', providerStatus };
}

export async function syncDeposit(depositId, userId = null) {
  const row = get('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!row || (userId && row.user_id !== userId)) {
    throw new ApiError(404, 'Recharge introuvable.', 'NOT_FOUND');
  }
  if (row.status !== 'pending') {
    return { status: row.status, providerStatus: row.provider_status || null, message: null };
  }
  if (!row.provider_ref) {
    return {
      status: 'pending',
      providerStatus: row.provider_status || 'manual',
      message: 'En attente de validation par un administrateur.',
    };
  }

  try {
    const result = await verifyPayment(row.provider_ref);
    const applied = applyDepositStatus(row, result.status);
    return { ...applied, message: null };
  } catch (error) {
    throw toApiError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Retraits (payout)                                                   */
/* ------------------------------------------------------------------ */

export async function startWithdrawal(userId, input) {
  const created = createWithdrawal(userId, input);
  const row = withdrawalByReference(created.reference);
  if (!row) throw new ApiError(500, 'Retrait introuvable après création.', 'INTERNAL');

  const config = paymentConfig();
  if (!isAutomated(row.method)) {
    run("UPDATE withdrawals SET provider = 'manual', provider_status = 'manual' WHERE id = ?", [row.id]);
    return {
      ...created,
      automated: false,
      mode: config.mode,
      message: 'Demande enregistrée — validation par un administrateur.',
    };
  }

  try {
    const payout = await createPayout({
      amount: row.amount,
      method: row.method,
      msisdn: row.account_number,
      fullName: row.holder_name,
      description: `Retrait ${row.reference}`,
      reference: row.reference,
    });

    run(
      "UPDATE withdrawals SET provider = 'alphapay', provider_ref = ?, provider_status = ?, synced_at = ? WHERE id = ?",
      [payout.providerId, String(payout.status || 'PENDING').toUpperCase(), stampNow(), row.id],
    );

    return {
      reference: row.reference,
      amount: row.amount,
      status: 'pending',
      automated: true,
      mode: config.mode,
      providerStatus: payout.status,
      message: payout.message || 'Retrait envoyé au fournisseur — paiement en cours.',
    };
  } catch (error) {
    // Le débit est annulé et le montant recrédité par reviewWithdrawal.
    try {
      reviewWithdrawal(SYSTEM_ACTOR, row.id, 'reject', `Paiement impossible : ${error.message}`);
    } catch {
      /* déjà traitée */
    }
    throw toApiError(error);
  }
}

function applyWithdrawalStatus(row, providerStatus) {
  const normalized = normalizeStatus(providerStatus);
  run('UPDATE withdrawals SET provider_status = ?, synced_at = ? WHERE id = ?', [
    String(providerStatus || normalized).toUpperCase(),
    stampNow(),
    row.id,
  ]);

  if (normalized === 'success') {
    reviewWithdrawal(SYSTEM_ACTOR, row.id, 'approve', 'Payout AlphaPay confirmé');
    return { status: 'paid', providerStatus };
  }
  if (normalized === 'failed' || normalized === 'cancelled' || normalized === 'refunded') {
    reviewWithdrawal(SYSTEM_ACTOR, row.id, 'reject', 'Payout non abouti chez AlphaPay');
    return { status: 'rejected', providerStatus };
  }
  return { status: 'pending', providerStatus };
}

export async function syncWithdrawal(withdrawalId, userId = null) {
  const row = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
  if (!row || (userId && row.user_id !== userId)) {
    throw new ApiError(404, 'Retrait introuvable.', 'NOT_FOUND');
  }
  if (row.status !== 'pending') {
    return { status: row.status, providerStatus: row.provider_status || null, message: null };
  }
  if (!row.provider_ref) {
    return {
      status: 'pending',
      providerStatus: row.provider_status || 'manual',
      message: 'En attente de validation par un administrateur.',
    };
  }

  try {
    const result = await verifyPayout(row.provider_ref);
    const applied = applyWithdrawalStatus(row, result.status);
    return { ...applied, message: null };
  } catch (error) {
    throw toApiError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Webhooks                                                            */
/* ------------------------------------------------------------------ */

/**
 * Applique un événement fournisseur déjà authentifié.
 * Retourne { handled, type, status } — jamais d'exception sur un doublon.
 */
export function handleProviderEvent(event, data) {
  const payload = data || {};
  const providerId = payload.id || null;
  const providerStatus = payload.status || null;

  if (!providerId && !providerStatus) {
    return { handled: false, reason: 'payload_incomplete' };
  }

  if (providerId) {
    const deposit = get('SELECT * FROM deposits WHERE provider_ref = ?', [providerId]);
    if (deposit) {
      if (deposit.status !== 'pending') {
        return { handled: true, type: 'deposit', status: deposit.status, duplicate: true };
      }
      return { handled: true, type: 'deposit', ...applyDepositStatus(deposit, providerStatus) };
    }

    const withdrawal = get('SELECT * FROM withdrawals WHERE provider_ref = ?', [providerId]);
    if (withdrawal) {
      if (withdrawal.status !== 'pending') {
        return { handled: true, type: 'withdrawal', status: withdrawal.status, duplicate: true };
      }
      return { handled: true, type: 'withdrawal', ...applyWithdrawalStatus(withdrawal, providerStatus) };
    }
  }

  return { handled: false, reason: 'unknown_transaction', event: event || null };
}

/** Résumé du fournisseur pour l'interface (aucun secret exposé). */
export function paymentSummary() {
  const config = paymentConfig();
  return {
    provider: 'AlphaPay',
    automated: config.automated,
    mode: config.mode,
    country: config.country,
    currency: config.currency,
    methods: automatedMethods(),
    automatedMethods: automatedMethods(),
    webhookConfigured: Boolean(config.webhookSecret),
  };
}
