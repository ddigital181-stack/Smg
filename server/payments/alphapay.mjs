/**
 * Client HTTP AlphaPay — contrat réel (docs.alphapay.me).
 *
 * Encaissez : POST /payments/softpay/   (push mobile money, checkout_url éventuel)
 * Retrait   : POST /payouts/initialize/ (mobile money, IP whitelist requise)
 * Statut    : GET  /payments/{id}/verify/ et GET /payouts/{id}/verify/
 *
 * Réponses enveloppées : { success, data, code }. Les erreurs sont traduites
 * en messages exploitables par l'utilisateur final.
 */
import { networkFor, paymentConfig } from './config.mjs';

export class PaymentProviderError extends Error {
  constructor(message, { code = 'PROVIDER_ERROR', status = null, raw = null } = {}) {
    super(message);
    this.name = 'PaymentProviderError';
    this.code = code;
    this.status = status;
    this.raw = raw;
  }
}

const MESSAGES = {
  ip_not_whitelisted:
    "L'adresse IP du serveur n'est pas autorisée par AlphaPay pour les retraits (whitelist IP à configurer côté marchand).",
  prepayment_otp_missing:
    'Ce réseau exige un code de prépaiement avant l’envoi. Composez le code USSD indiqué, puis relancez.',
  invalid_method: 'Ce réseau mobile money n’est pas pris en charge pour ce pays.',
  insufficient_funds: 'Solde marchand AlphaPay insuffisant pour ce retrait.',
  insufficient_balance: 'Solde marchand AlphaPay insuffisant pour ce retrait.',
  not_found: 'Transaction introuvable chez le fournisseur.',
  invalid_api_key: 'Clé API AlphaPay invalide ou révoquée.',
  unauthorized: 'Clé API AlphaPay invalide ou expirée.',
  forbidden: 'Cette opération est refusée par AlphaPay (permissions ou IP non autorisée).',
  invalid_amount: 'Montant refusé par le fournisseur.',
  validation_error: 'Données refusées par le fournisseur de paiement.',
};

function translateError(code, fallback) {
  return MESSAGES[code] || fallback || 'Erreur du service de paiement.';
}

/** Montant au format attendu par l'API (chaîne à 2 décimales). */
export function amountString(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new PaymentProviderError('Montant invalide.', { code: 'INVALID_AMOUNT' });
  }
  return `${Math.round(amount)}.00`;
}

async function call(pathname, { method = 'GET', body = null, idempotencyKey = null } = {}) {
  const config = paymentConfig();
  if (!config.apiKey) {
    throw new PaymentProviderError("Le service de paiement automatisé n'est pas configuré.", {
      code: 'NOT_CONFIGURED',
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const headers = {
      Authorization: `Bearer ${config.apiKey}`,
      Accept: 'application/json',
    };
    if (body) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = String(idempotencyKey).slice(0, 120);

    const response = await fetch(`${config.baseUrl}${pathname}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    const code = payload?.code || payload?.error_code || (response.ok ? null : `HTTP_${response.status}`);
    if (!response.ok || payload?.success === false || (code && !response.ok)) {
      throw new PaymentProviderError(translateError(code, payload?.message || payload?.detail), {
        code: code || 'PROVIDER_ERROR',
        status: response.status,
        raw: payload,
      });
    }

    return payload?.data ?? payload ?? {};
  } catch (error) {
    if (error instanceof PaymentProviderError) throw error;
    if (error?.name === 'AbortError') {
      throw new PaymentProviderError('Le service de paiement ne répond pas. Réessayez dans un instant.', {
        code: 'TIMEOUT',
      });
    }
    throw new PaymentProviderError('Service de paiement momentanément injoignable.', { code: 'NETWORK' });
  } finally {
    clearTimeout(timer);
  }
}

function splitName(fullName) {
  const parts = String(fullName || 'Client SMG').trim().split(/\s+/);
  const first = parts.shift() || 'Client';
  return { first_name: first, last_name: parts.join(' ') || 'SMG' };
}

function digits(value) {
  return String(value || '').replace(/[^\d+]/g, '');
}

/** Encaissement mobile money (push sur le téléphone du client). */
export async function createPayment({ amount, method, phone, fullName, description, reference }) {
  const config = paymentConfig();
  const network = networkFor(method);
  if (!network) {
    throw new PaymentProviderError('Ce moyen de paiement ne peut pas être automatisé.', {
      code: 'UNSUPPORTED_METHOD',
    });
  }

  const name = splitName(fullName);
  const body = {
    amount: amountString(amount),
    currency: config.currency,
    country: config.country,
    description: String(description || `Recharge portefeuille ${reference}`).slice(0, 180),
    customer: {
      email: `${digits(phone).replace(/\D/g, '') || 'client'}@smg.local`,
      first_name: name.first_name,
      last_name: name.last_name,
      phone: digits(phone),
    },
    network,
  };
  if (config.returnUrl) body.return_url = config.returnUrl;

  const data = await call('/payments/softpay/', { method: 'POST', body, idempotencyKey: reference });
  return {
    providerId: data.id || null,
    status: data.status || 'PENDING',
    checkoutUrl: data.checkout_url || null,
    instructions: data.instructions || null,
    message: data.message || null,
  };
}

/** Retrait mobile money vers un bénéficiaire. */
export async function createPayout({ amount, method, msisdn, fullName, description, reference }) {
  const config = paymentConfig();
  const network = networkFor(method);
  if (!network) {
    throw new PaymentProviderError('Ce moyen de retrait ne peut pas être automatisé.', {
      code: 'UNSUPPORTED_METHOD',
    });
  }

  const name = splitName(fullName);
  const body = {
    amount: amountString(amount),
    currency: config.currency,
    country: config.country,
    description: String(description || `Retrait ${reference}`).slice(0, 180),
    customer: {
      email: `${digits(msisdn).replace(/\D/g, '') || 'client'}@smg.local`,
      first_name: name.first_name,
      last_name: name.last_name,
      phone: digits(msisdn),
    },
    method: network,
    recipient: { msisdn: digits(msisdn) },
  };

  const data = await call('/payouts/initialize/', { method: 'POST', body, idempotencyKey: reference });
  return {
    providerId: data.id || null,
    status: data.status || 'PENDING',
    message: data.message || null,
  };
}

/** Statut réel d'un encaissement (revérifié côté gateway si PENDING). */
export async function verifyPayment(providerId) {
  const data = await call(`/payments/${encodeURIComponent(providerId)}/verify/`);
  return { status: data.status || 'PENDING', raw: data };
}

/** Statut réel d'un retrait. */
export async function verifyPayout(providerId) {
  const data = await call(`/payouts/${encodeURIComponent(providerId)}/verify/`);
  return { status: data.status || 'PENDING', raw: data };
}

/**
 * Vérifie la clé API et la connectivité (lecture seule, aucun mouvement de fonds).
 * Utilisé par le panneau admin pour valider la configuration.
 */
export async function testConnection() {
  const config = paymentConfig();
  if (!config.apiKey) {
    throw new PaymentProviderError("Aucune clé API AlphaPay n'est enregistrée.", { code: 'NOT_CONFIGURED' });
  }

  const data = await call(`/networks/?country=${encodeURIComponent(config.country)}`);
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.networks)
        ? data.networks
        : [];

  return {
    ok: true,
    mode: config.mode,
    country: config.country,
    currency: config.currency,
    message: `Connexion AlphaPay établie en mode ${config.mode === 'sandbox' ? 'sandbox' : 'production'} (${config.country}).`,
    networks: list.map((item) => item?.code || item?.name).filter(Boolean).slice(0, 12),
  };
}

/** Normalise un statut fournisseur vers nos statuts internes. */
export function normalizeStatus(status) {
  const value = String(status || '').toUpperCase();
  if (['SUCCESS', 'SUCCESSFUL', 'PAID', 'COMPLETED', 'SETTLED'].includes(value)) return 'success';
  if (['FAILED', 'ERROR', 'DECLINED', 'REJECTED'].includes(value)) return 'failed';
  if (['CANCELLED', 'CANCELED', 'EXPIRED'].includes(value)) return 'cancelled';
  if (['REFUNDED', 'REVERSED'].includes(value)) return 'refunded';
  return 'pending';
}
