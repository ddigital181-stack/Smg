import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import './db.mjs';
import authRoutes from './routes/auth.mjs';
import userRoutes from './routes/user.mjs';
import adminRoutes from './routes/admin.mjs';
import paymentWebhook from './routes/payments.mjs';
import { ApiError, ensureAdminUser, ensureAwaAccount } from './engine.mjs';
import { paymentSummary } from './payments/service.mjs';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Webhook AlphaPay : corps brut obligatoire pour la signature HMAC,
// monté AVANT express.json().
app.use('/api/payments/webhook', express.raw({ type: '*/*', limit: '256kb' }), paymentWebhook);

app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'smg-platform', time: new Date().toISOString() });
});

app.get('/api/payments/status', (req, res) => {
  res.json(paymentSummary());
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', userRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ressource API introuvable.', code: 'NOT_FOUND' });
});

const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error instanceof ApiError ? error.status : Number(error.status) || 500;
  if (status >= 500) console.error('[api]', error);
  res.status(status).json({
    error: error instanceof ApiError ? error.message : 'Erreur interne du serveur.',
    code: error.code || 'INTERNAL',
  });
});

ensureAdminUser();
ensureAwaAccount();

const port = Number(process.env.PORT) || 3001;
app.listen(port, '0.0.0.0', () => {
  console.log(`[smg] serveur prêt sur http://0.0.0.0:${port}`);
});
