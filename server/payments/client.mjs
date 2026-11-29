/**
 * Client HTTP du fournisseur de paiement.
 *
 * Le contrat ci-dessous est celui de NOTRE adaptateur : il décrit les champs
 * envoyés et les champs acceptés en retour. Les chemins d'appel sont
 * configurables (ALPHAPAY_COLLECT_PATH, ALPHAPAY_PAYOUT_PATH,
 * ALPHAPAY_STATUS_PATH) afin d'être alignés sur la documentation réelle du
 * compte marchand sans modifier le code.
 */
import crypto from 'node:crypto';
import { PAYMENT_CONFIG } from './config.mjs';

const STATUS_MAP = {
  success: 'completed',
  successful: 'completed',
  completed: 'completed',
  complete: 'completed',
  paid: 'completed',
  approved: 'completed',
  settled: 'completed',
  done: 'completed',
  failed: 'failed',
  failure: 'failed',
  cancelled: 'failed',
  canceled: 'failed',
  rejected: 'failed',
  declined: 'failed',
  expired: 'failed',
  error: 'failed',
  refunded: 'failed',
  pending: 'pending',
  created: 'pending',
  initiated: 'pending',
  queued: 'pending',
  processing: 'processing',
  in_progress: 'processing',
  submitted: 'processing',
  sent: 'processing',
};

export function mapStatus(raw) {
  const key = String(raw || '').toLowerCase().trim();
  return STATUS_MAP[key] || 'pending';
}

/** Signature HMAC-SHA256 utilisée pour authentifier les notifications. */
export function sign(secret, timestamp, rawBody) {
  const payload = timestamp ? `${timestamp}.${rawBody}` : rawBody;
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

/**
 * Vérifie la signature d'un webhook en temps constant.
 * Refus explicite si aucun secret n'est configuré : on n'accepte jamais
 * une notification non authentifiée pour créditer un portefeuille.
 */
export function verifySignature({ headers = {}, rawBody = '' }) {
  const secret = PAYMENT_CONFIG.webhookSecret;
  if (!secret) return { ok: false, reason: 'not_configured' };

  const timestamp = headers['x-alphapay-timestamp'] || headers['x-timestamp'] || '';
  const provided = headers['x-alphapay-signature'] || headers['x-signature'] || '';
  if (!provided) return { ok: false, reason: 'missing_signature' };

  const expected = sign(secret, timestamp, rawBody);
  const a = Buffer.from(String(provided).toLowerCase(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return { ok: false, reason: 'mismatch' };
  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'mismatch' };
}

function pick(source, keys) {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}

/** Normalise une réponse fournisseur, quelle que soit l'enveloppe utilisée. */
export function readTransaction(payload) {
  const root = payload && typeof payload === 'object'
    ? (payload.data && typeof payload.data === 'object' ? payload.data : payload)
    : {};
  const rawStatus = pick(root, ['status', 'state', 'payment_status', 'transaction_status', 'payout_status']);
  return {
    reference: pick(root, ['reference', 'merchant_reference', 'external_id', 'client_reference', 'order_id', 'custom_id']),
    providerRef: pick(root, ['id', 'transaction_id', 'transactionId', 'payment_id', 'payout_id', 'uuid']),
    status: mapStatus(rawStatus),
    rawStatus: rawStatus ? String(rawStatus) : null,
    paymentUrl: pick(root, ['payment_url', 'paymentUrl', 'checkout_url', 'redirect_url', 'pay_url', 'url']),
    message: pick(root, ['message', 'error_description', 'reason', 'detail']),
  };
}

async function callProvider(pathname, { method = 'POST', body, idempotencyKey } = {}) {
  const url = `${PAYMENT_CONFIG.baseUrl}${pathname}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAYMENT_CONFIG.timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${PAYMENT_CONFIG.apiKey}`,
        ...(PAYMENT_CONFIG.merchantId ? { 'X-Merchant-Id': PAYMENT_CONFIG.merchantId } : {}),
        ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text.slice(0, 500) };
      }
    }

    if (!response.ok) {
      const detail = data.message || data.error_description || data.error || data.raw;
      const error = new Error(
        typeof detail === 'string' && detail
          ? `AlphaPay : ${detail}`
          : `AlphaPay a répondu avec le statut ${response.status}.`,
      );
      error.status = 502;
      error.code = 'PROVIDER_ERROR';
      error.providerStatus = response.status;
      throw error;
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeout = new Error('AlphaPay n’a pas répondu dans le délai imparti.');
      timeout.status = 504;
      timeout.code = 'PROVIDER_TIMEOUT';
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const METHOD_CODES = {
  orange_money: 'ORANGE_MONEY',
  moov_money: 'MOOV_MONEY',
  wave: 'WAVE',
  virement: 'BANK_TRANSFER',
};

export function methodCode(method) {
  return METHOD_CODES[method] || 'ORANGE_MONEY';
}

/** Demande de collecte (recharge) : push mobile money vers le client. */
export function initiateCollection({ reference, amount, method, phone, description }) {
  return callProvider(PAYMENT_CONFIG.collectPath, {
    idempotencyKey: reference,
    body: {
      merchant_id: PAYMENT_CONFIG.merchantId || undefined,
      reference,
      amount,
      currency: PAYMENT_CONFIG.currency,
      method: methodCode(method),
      description: description || `Recharge ${reference}`,
      callback_url: PAYMENT_CONFIG.callbackUrl,
      customer: { phone, country: 'BF' },
    },
  });
}

/** Demande de payout (retrait) : versement vers le portefeuille du client. */
export function initiatePayout({ reference, amount, method, accountNumber, holderName }) {
  return callProvider(PAYMENT_CONFIG.payoutPath, {
    idempotencyKey: reference,
    body: {
      merchant_id: PAYMENT_CONFIG.merchantId || undefined,
      reference,
      amount,
      currency: PAYMENT_CONFIG.currency,
      method: methodCode(method),
      description: `Retrait ${reference}`,
      callback_url: PAYMENT_CONFIG.callbackUrl,
      recipient: {
        holder_name: holderName,
        phone: accountNumber,
        account_number: accountNumber,
        country: 'BF',
      },
    },
  });
}

/** Interrogation du statut d'une transaction déjà transmise. */
export function fetchTransaction(reference) {
  const pathname = PAYMENT_CONFIG.statusPath.replace('{reference}', encodeURIComponent(reference));
  return callProvider(pathname, { method: 'GET' });
}
