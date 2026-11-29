/**
 * Configuration du fournisseur AlphaPay.
 *
 * Ordre de priorité :
 *  1. Réglages enregistrés par un administrateur (table platform_settings),
 *     modifiables depuis le panneau admin sans redéploiement.
 *  2. Variables d'environnement (Settings → Environment variables), pour un
 *     amorçage par l'infrastructure.
 *
 * Une valeur volontairement effacée depuis le panneau (chaîne vide) prime sur
 * la variable d'environnement : l'administrateur peut donc désactiver
 * l'automatisation sans toucher à la configuration serveur.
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
import { getSetting, setSetting } from '../db.mjs';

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

/** Clés de réglages utilisées en base (panneau admin). */
export const SETTING_KEYS = {
  apiKey: 'alphapay_api_key',
  webhookSecret: 'alphapay_webhook_secret',
  baseUrl: 'alphapay_base_url',
  country: 'alphapay_country',
  currency: 'alphapay_currency',
  returnUrl: 'alphapay_return_url',
};

const UPDATED_KEY = 'alphapay_updated_at';

export class PaymentConfigError extends Error {
  constructor(message, code = 'INVALID_PAYMENT_CONFIG') {
    super(message);
    this.name = 'PaymentConfigError';
    this.code = code;
  }
}

function readEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readStored(settingKey) {
  let raw = null;
  try {
    raw = getSetting(settingKey);
  } catch {
    raw = null;
  }
  if (raw === null || raw === undefined) return { defined: false, value: null };
  const trimmed = String(raw).trim();
  return { defined: true, value: trimmed.length > 0 ? trimmed : null };
}

function resolve(settingKey, envName) {
  const stored = readStored(settingKey);
  if (stored.defined) return { value: stored.value, source: stored.value ? 'database' : 'disabled' };
  const env = readEnv(envName);
  return { value: env, source: env ? 'environment' : 'none' };
}

export function paymentConfig() {
  const apiKey = resolve(SETTING_KEYS.apiKey, 'ALPHAPAY_API_KEY');
  const webhookSecret = resolve(SETTING_KEYS.webhookSecret, 'ALPHAPAY_WEBHOOK_SECRET');
  const baseUrl = resolve(SETTING_KEYS.baseUrl, 'ALPHAPAY_BASE_URL');
  const country = resolve(SETTING_KEYS.country, 'ALPHAPAY_COUNTRY');
  const currency = resolve(SETTING_KEYS.currency, 'ALPHAPAY_CURRENCY');
  const returnUrl = resolve(SETTING_KEYS.returnUrl, 'ALPHAPAY_RETURN_URL');

  const mode = apiKey.value ? (apiKey.value.startsWith('sk_test') ? 'sandbox' : 'live') : 'simulated';

  return {
    mode,
    automated: Boolean(apiKey.value),
    apiKey: apiKey.value,
    baseUrl: (baseUrl.value || (mode === 'sandbox' ? SANDBOX_BASE_URL : LIVE_BASE_URL)).replace(/\/+$/, ''),
    webhookSecret: webhookSecret.value,
    country: (country.value || 'BF').toUpperCase(),
    currency: (currency.value || 'XOF').toUpperCase(),
    returnUrl: returnUrl.value,
    sources: {
      apiKey: apiKey.source,
      webhookSecret: webhookSecret.source,
      baseUrl: baseUrl.source,
      country: country.source,
      currency: currency.source,
      returnUrl: returnUrl.source,
    },
    updatedAt: readStored(UPDATED_KEY).value,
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

/* ------------------------------------------------------------------ */
/* Panneau administrateur                                             */
/* ------------------------------------------------------------------ */

/** Masque une clé : sk_test_ab••••••••1234 */
export function maskSecret(value) {
  if (!value) return null;
  const text = String(value);
  if (text.length <= 10) return `${text.slice(0, 2)}••••`;
  return `${text.slice(0, 8)}••••${text.slice(-4)}`;
}

/** Vue administrateur : aucun secret en clair. */
export function adminPaymentConfig() {
  const config = paymentConfig();
  return {
    provider: 'AlphaPay',
    mode: config.mode,
    automated: config.automated,
    country: config.country,
    currency: config.currency,
    baseUrl: config.baseUrl,
    returnUrl: config.returnUrl || '',
    apiKey: {
      configured: Boolean(config.apiKey),
      hint: maskSecret(config.apiKey),
      source: config.sources.apiKey,
    },
    webhookSecret: {
      configured: Boolean(config.webhookSecret),
      hint: maskSecret(config.webhookSecret),
      source: config.sources.webhookSecret,
    },
    networks: Object.values(NETWORKS),
    networkLabels: NETWORK_LABELS,
    updatedAt: config.updatedAt,
  };
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Enregistre la configuration envoyée par l'administrateur.
 * Les champs absents ne sont pas modifiés ; une chaîne vide efface la valeur.
 */
export function savePaymentConfig(input = {}) {
  const writes = [];
  const pick = (key) => (input[key] === undefined ? undefined : String(input[key] ?? '').trim());

  const apiKey = pick('apiKey');
  if (apiKey !== undefined && apiKey !== '') {
    if (!/^sk_(test|live)_[A-Za-z0-9_-]{4,}$/.test(apiKey)) {
      throw new PaymentConfigError(
        'Clé API invalide : elle doit commencer par sk_test_ (sandbox) ou sk_live_ (production).',
        'INVALID_API_KEY',
      );
    }
    writes.push([SETTING_KEYS.apiKey, apiKey]);
  }

  const webhookSecret = pick('webhookSecret');
  if (webhookSecret !== undefined && webhookSecret !== '') {
    if (webhookSecret.length < 8) {
      throw new PaymentConfigError('Le secret webhook doit contenir au moins 8 caractères.', 'INVALID_WEBHOOK_SECRET');
    }
    writes.push([SETTING_KEYS.webhookSecret, webhookSecret]);
  }

  const baseUrl = pick('baseUrl');
  if (baseUrl !== undefined && baseUrl !== '') {
    if (!isHttpsUrl(baseUrl)) {
      throw new PaymentConfigError("L'URL de base doit être une adresse https:// complète.", 'INVALID_BASE_URL');
    }
    writes.push([SETTING_KEYS.baseUrl, baseUrl.replace(/\/+$/, '')]);
  }

  const country = pick('country');
  if (country !== undefined) {
    const normalized = country.toUpperCase();
    if (normalized !== '' && !/^[A-Z]{2}$/.test(normalized)) {
      throw new PaymentConfigError('Le pays doit être un code à deux lettres (ex. BF).', 'INVALID_COUNTRY');
    }
    writes.push([SETTING_KEYS.country, normalized]);
  }

  const currency = pick('currency');
  if (currency !== undefined) {
    const normalized = currency.toUpperCase();
    if (normalized !== '' && !/^[A-Z]{3}$/.test(normalized)) {
      throw new PaymentConfigError('La devise doit être un code à trois lettres (ex. XOF).', 'INVALID_CURRENCY');
    }
    writes.push([SETTING_KEYS.currency, normalized]);
  }

  const returnUrl = pick('returnUrl');
  if (returnUrl !== undefined && returnUrl !== '') {
    if (!isHttpsUrl(returnUrl)) {
      throw new PaymentConfigError("L'URL de retour doit être une adresse https:// complète.", 'INVALID_RETURN_URL');
    }
    writes.push([SETTING_KEYS.returnUrl, returnUrl]);
  }

  for (const [key, value] of writes) setSetting(key, value);
  setSetting(UPDATED_KEY, new Date().toISOString());
  return adminPaymentConfig();
}

/** Désactive l'automatisation : les secrets sont effacés, les demandes redeviennent manuelles. */
export function clearPaymentConfig() {
  for (const key of Object.values(SETTING_KEYS)) setSetting(key, '');
  setSetting(UPDATED_KEY, new Date().toISOString());
  return adminPaymentConfig();
}
