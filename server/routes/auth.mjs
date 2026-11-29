import express from 'express';
import { createSession, destroySession, publicUser, requireAuth } from '../auth.mjs';
import { ApiError, authenticate, dashboard, registerUser } from '../engine.mjs';

const router = express.Router();

router.post('/register', (req, res) => {
  const { fullName, phone, password, confirmPassword, referralCode, country } = req.body || {};
  const user = registerUser({ fullName, phone, password, confirmPassword, referralCode, country });
  createSession(res, req, user.id);
  res.status(201).json({ user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { phone, password } = req.body || {};
  if (!phone || !password) throw new ApiError(400, 'Numéro de téléphone et mot de passe requis.', 'MISSING_FIELDS');
  const user = authenticate({ phone, password });
  createSession(res, req, user.id);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), dashboard: dashboard(req.user.id) });
});

export default router;
