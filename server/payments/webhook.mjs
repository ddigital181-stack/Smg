/**
 * Vérification de la signature des webhooks AlphaPay.
 *
 * En-têtes : X-Webhook-Signature, X-Webhook-Timestamp.
 * Signature = HMAC-SHA256(secret, `${timestamp}.${corps brut}`).
 * Une tolérance de 300 s limite les rejeux d'anciennes notifications.
 */
import crypto from 'node:crypto';
import { paymentConfig } from './config.mjs';

export const SIGNATURE_TOLERANCE_SECONDS = 300;

function safeEqual(a, b) {
  const bufferA = Buffer.from(a, 'utf8');
  const bufferB = Buffer.from(b, 'utf8');
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * @returns {{ok: boolean, reason?: string}}
 */
export function verifyWebhookSignature({ rawBody, signature, timestamp }) {
  const config = paymentConfig();
  if (!config.webhookSecret) {
    return { ok: false, reason: 'webhook_secret_missing' };
  }
  if (!signature) return { ok: false, reason: 'signature_missing' };
  if (!timestamp) return { ok: false, reason: 'timestamp_missing' };

  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return { ok: false, reason: 'timestamp_invalid' };
  const age = Math.abs(Math.floor(Date.now() / 1000) - seconds);
  if (age > SIGNATURE_TOLERANCE_SECONDS) return { ok: false, reason: 'timestamp_expired' };

  const body = typeof rawBody === 'string' ? rawBody : Buffer.from(rawBody || '').toString('utf8');
  const provided = String(signature).trim().replace(/^sha256=/i, '');

  const hex = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
  if (safeEqual(provided, hex)) return { ok: true };

  const base64 = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(`${timestamp}.${body}`)
    .digest('base64');
  if (safeEqual(provided, base64)) return { ok: true };

  return { ok: false, reason: 'signature_invalid' };
}
