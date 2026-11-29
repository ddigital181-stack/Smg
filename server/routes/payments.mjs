/**
 * Webhook du fournisseur de paiement.
 *
 * Monté avec un parseur brut AVANT express.json() afin que la signature
 * HMAC soit calculée sur le corps exact reçu. Toute notification dont la
 * signature est absente ou invalide est refusée : aucun portefeuille ne
 * peut être crédité par un appel non authentifié.
 */
import express from 'express';
import { verifySignature } from '../payments/client.mjs';
import { applyEvent } from '../payments/service.mjs';

const router = express.Router();

function pickReference(root, payload) {
  return (
    root.reference ||
    root.merchant_reference ||
    root.external_id ||
    root.client_reference ||
    payload.reference ||
    null
  );
}

function inferKind(root, payload) {
  const hint = String(root.kind || root.type || payload.kind || payload.type || '').toLowerCase();
  if (hint.includes('payout') || hint.includes('withdraw') || hint.includes('disburse')) return 'withdrawal';
  if (hint.includes('collect') || hint.includes('deposit') || hint.includes('payment')) return 'deposit';
  return undefined;
}

router.post('/', async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : typeof req.body === 'string'
      ? req.body
      : '';

  const check = verifySignature({ headers: req.headers, rawBody });
  if (!check.ok) {
    res.status(401).json({
      error: 'Notification non authentifiée.',
      code: 'INVALID_SIGNATURE',
      reason: check.reason,
    });
    return;
  }

  let payload = {};
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    res.status(400).json({ error: 'Charge utile illisible.', code: 'INVALID_PAYLOAD' });
    return;
  }

  const root = payload.data && typeof payload.data === 'object' ? payload.data : payload;
  const eventId = payload.event_id || payload.webhook_id || payload.notification_id || null;

  try {
    const result = await applyEvent({
      eventId,
      reference: pickReference(root, payload),
      providerRef: root.id || root.transaction_id || root.payout_id || null,
      status: root.status || root.state || payload.status || null,
      kind: inferKind(root, payload),
      payload,
    });
    res.json({ received: true, ...result });
  } catch (error) {
    console.error('[payments] webhook failed', error.message);
    res.status(500).json({ error: 'Traitement de la notification impossible.', code: 'WEBHOOK_FAILED' });
  }
});

export default router;
