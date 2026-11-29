/**
 * Configuration du fournisseur AlphaPay.
 *
 * Aucun secret dans le dépôt : tout vient des variables d'environnement
 * (Settings → Environment variables).
 *
 *  - ALPHAPAY_API_KEY         sk_test_... (sandbox) ou sk_live_... (réel)
 *  - ALPHAPAY_WEBHOOK_SECRET  secret de signature des webhooks
 *  - ALPHAPAY_BASE_URL        optionnel, sinon déduit de la clé
 *  - ALPHAPAY_COUNTRY         défaut BF (Burkina Faso)
 *  - ALPHAPAY_CURRENCY        défaut XOF
 *  - ALPHAPAY_RETURN_URL      optionnel, page de retour après paiement hébergé
 *
 * Sans clé, la plateforme reste utilisable : les demandes sont enregistrées
 * et validées manuellement par un administrateur, et clairement signalées
 * comme non automatisées.
 */

const SANDBOX_BASE_URL = 'https://sandbox-api.alphapay.me/api/v1';
const LIVE_BASE_URL = 'https://api.alphapay.me/api/v1';

/** Codes réseau AlphaPay pour le Burkina Faso (devise XOF). */
export const NETWORKS = {
  orange_money: 'orange_bf',
  moov_money: 'moov_bf',
};

export const NETWORK_LABELS = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
};

function readEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function paymentConfig() {
  const apiKey = readEnv('ALPHAPAY_API_KEY');
  const mode = apiKey ? (apiKey.startsWith('sk_test') ? 'sandbox' : 'live') : 'simulated';
  const explicitBase = readEnv('ALPHAPAY_BASE_URL');
  return {
    mode,
    automated: Boolean(apiKey),
    apiKey,
    baseUrl: (explicitBase || (mode === 'sandbox' ? SANDBOX_BASE_URL : LIVE_BASE_URL)).replace(/\/+$/, ''),
    webhookSecret: readEnv('ALPHAPAY_WEBHOOK_SECRET'),
    country: (readEnv('ALPHAPAY_COUNTRY') || 'BF').toUpperCase(),
    currency: (readEnv('ALPHAPAY_CURRENCY') || 'XOF').toUpperCase(),
    returnUrl: readEnv('ALPHAPAY_RETURN_URL'),
  };
}

/** Code réseau AlphaPay correspondant à un moyen de paiement de la plateforme. */
export function networkFor(method) {
  return NETWORKS[method] || null;
}

/** Moyens de paiement réellement automatisables (push mobile money). */
export function automatedMethods() {
  return Object.keys(NETWORKS);
}

/** Informations publiques (aucun secret) destinées à l'interface. */
export function publicPaymentInfo() {
  const config = paymentConfig();
  return {
    automated: config.automated,
    mode: config.mode,
    provider: 'AlphaPay',
    country: config.country,
    currency: config.currency,
    automatedMethods: automatedMethods(),
    methodLabels: NETWORK_LABELS,
  };
}
