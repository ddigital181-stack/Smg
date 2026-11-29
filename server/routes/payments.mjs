/**
 * Webhook AlphaPay.
 *
 * Monté avec un parseur brut AVANT express.json() : la signature HMAC est
 * calculée sur le corps exact reçu (voir payments/webhook.mjs).
 * Toute notification non signée est refusée — aucun portefeuille ne peut
 * être crédité par un appel non authentifié.
 */
import express from 'express';
import { handleProviderEvent } from '../payments/service.mjs';
import { verifyWebhookSignature } from '../payments/webhook.mjs';

const router = express.Router();

router.post('/', (req, res) => {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : typeof req.body === 'string'
      ? req.body
      : '';

  const check = verifyWebhookSignature({
    rawBody,
    signature: req.get('x-webhook-signature') || req.get('x-alphapay-signature'),
    timestamp: req.get('x-webhook-timestamp') || req.get('x-alphapay-timestamp'),
  });

  if (!check.ok) {
    // 401 volontairement identique quel que soit le motif exact côté client.
    console.warn('[payments] webhook refusé:', check.reason);
    res.status(401).json({ error: 'Notification non authentifiée.', code: 'INVALID_SIGNATURE' });
    return;
  }

  let payload = {};
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    res.status(400).json({ error: 'Charge utile illisible.', code: 'INVALID_PAYLOAD' });
    return;
  }

  const event = payload.event || payload.type || null;
  const data = payload.data && typeof payload.data === 'object' ? payload.data : payload;

  try {
    const result = handleProviderEvent(event, data);
    res.json({ received: true, ...result });
  } catch (error) {
    console.error('[payments] webhook échoué:', error.message);
    res.status(500).json({ error: 'Traitement de la notification impossible.', code: 'WEBHOOK_FAILED' });
  }
});

export default router;
