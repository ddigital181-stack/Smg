/**
 * Configuration du fournisseur de paiement (AlphaPay).
 *
 * Aucun secret n'est écrit dans le dépôt : tout provient des variables
 * d'environnement (Settings → Environment variables).
 *
 * Tant que ALPHAPAY_BASE_URL et ALPHAPAY_API_KEY ne sont pas fournis,
 * la plateforme fonctionne en mode `simulated` : les demandes restent
 * enregistrées et validées par un administrateur, et sont explicitement
 * présentées comme simulées dans l'interface.
 */

const env = process.env;

function clean(value) {
  return String(value === undefined || value === null ? '' : value).trim();
}

function flag(value, fallback) {
  const raw = clean(value).toLowerCase();
  if (!raw) return fallback;
  return !['0', 'false', 'no', 'off'].includes(raw);
}

export const PAYMENT_CONFIG = {
  provider: 'alphapay',
  baseUrl: clean(env.ALPHAPAY_BASE_URL).replace(/\/+$/, ''),
  apiKey: clean(env.ALPHAPAY_API_KEY),
  merchantId: clean(env.ALPHAPAY_MERCHANT_ID),
  webhookSecret: clean(env.ALPHAPAY_WEBHOOK_SECRET),
  currency: clean(env.ALPHAPAY_CURRENCY) || 'XOF',
  collectPath: clean(env.ALPHAPAY_COLLECT_PATH) || '/v1/collections',
  payoutPath: clean(env.ALPHAPAY_PAYOUT_PATH) || '/v1/payouts',
  statusPath: clean(env.ALPHAPAY_STATUS_PATH) || '/v1/transactions/{reference}',
  callbackUrl: clean(env.ALPHAPAY_CALLBACK_URL) || `${clean(env.PUBLIC_BASE_URL).replace(/\/+$/, '')}/api/payments/webhook`,
  timeoutMs: Number(clean(env.ALPHAPAY_TIMEOUT_MS)) || 20000,
  autoPayout: flag(env.ALPHAPAY_AUTO_PAYOUT, true),
};

/** Le fournisseur est-il réellement configuré ? */
export function isLive() {
  return Boolean(PAYMENT_CONFIG.baseUrl && PAYMENT_CONFIG.apiKey);
}

export function mode() {
  return isLive() ? 'live' : 'simulated';
}
