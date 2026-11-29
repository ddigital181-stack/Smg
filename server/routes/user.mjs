import express from 'express';
import { requireAuth, publicUser, hashPassword, verifyPassword } from '../auth.mjs';
import {
  ApiError,
  accrueEarnings,
  chartLast7Days,
  createDeposit,
  createWithdrawal,
  dashboard,
  getPayoutAccount,
  listActivities,
  listMachines,
  listTransactions,
  listUserDeposits,
  listUserMachines,
  listUserWithdrawals,
  logActivity,
  notify,
  purchaseMachine,
  savePayoutAccount,
  teamLevel,
  teamOverview,
  walletSummary,
} from '../engine.mjs';
import { bonusStatus, claimDailyBonus } from '../bonus.mjs';
import { publicPaymentInfo } from '../payments/config.mjs';
import {
  paymentSummary,
  startDeposit,
  startWithdrawal,
  syncDeposit,
  syncWithdrawal,
} from '../payments/service.mjs';
import { all, get, insert, run } from '../db.mjs';

const router = express.Router();
router.use(requireAuth);

router.get('/dashboard', (req, res) => {
  res.json(dashboard(req.user.id));
});

router.get('/machines', (req, res) => {
  res.json({ machines: listMachines(), wallet: walletSummary(req.user.id) });
});

router.get('/machines/mine', (req, res) => {
  accrueEarnings(req.user.id);
  res.json({ machines: listUserMachines(req.user.id) });
});

router.post('/machines/:id/purchase', (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'] || (req.body || {}).idempotencyKey;
  const machineId = Number(req.params.id);
  const result = purchaseMachine(req.user.id, machineId, idempotencyKey);
  const catalog = get('SELECT id, code, name, price, daily_income, cycle_days FROM machines WHERE id = ?', [machineId]);
  const owned = result.machineInstanceId
    ? listUserMachines(req.user.id).find((machine) => machine.id === result.machineInstanceId) || null
    : null;
  res.status(201).json({
    ...result,
    machine: owned || (catalog
      ? {
          id: result.machineInstanceId || 0,
          code: catalog.code,
          name: catalog.name,
          pricePaid: catalog.price,
          dailyIncome: catalog.daily_income,
          cycleDays: catalog.cycle_days,
          status: 'active',
        }
      : null),
    wallet: walletSummary(req.user.id),
  });
});

router.get('/activities', (req, res) => {
  accrueEarnings(req.user.id);
  const { category = 'all', from, to } = req.query;
  res.json({
    items: listActivities(req.user.id, { category, from, to }),
    transactions: listTransactions(req.user.id, { type: category === 'all' ? 'all' : undefined, from, to, limit: 120 }),
    chart: chartLast7Days(req.user.id),
  });
});

router.get('/transactions', (req, res) => {
  const { type, from, to } = req.query;
  res.json({ items: listTransactions(req.user.id, { type, from, to }) });
});

router.get('/payments/config', (req, res) => {
  res.json(publicPaymentInfo());
});

router.get('/wallet', (req, res) => {
  accrueEarnings(req.user.id);
  res.json({
    wallet: walletSummary(req.user.id),
    user: publicUser(req.user),
    deposits: listUserDeposits(req.user.id),
    withdrawals: listUserWithdrawals(req.user.id),
    payoutAccount: getPayoutAccount(req.user.id),
    payment: paymentSummary(),
  });
});

// Recharge : push mobile money AlphaPay si la clé API est configurée,
// sinon la demande reste en attente de validation administrateur.
router.post('/wallet/deposit', async (req, res) => {
  const { amount, method, phone, fullName } = req.body || {};
  const result = await startDeposit(req.user.id, { amount, method, phone, fullName });
  const row = result?.reference
    ? get('SELECT id FROM deposits WHERE reference = ?', [result.reference])
    : null;
  res.status(201).json({ ...result, depositId: row?.id ?? null, wallet: walletSummary(req.user.id) });
});

router.post('/wallet/deposit/:id/sync', async (req, res) => {
  const result = await syncDeposit(Number(req.params.id), req.user.id);
  res.json({ ...result, wallet: walletSummary(req.user.id) });
});

// Retrait : payout mobile money AlphaPay si configuré, sinon validation admin.
router.post('/wallet/withdraw', async (req, res) => {
  const { amount, holderName, method, accountNumber, phone } = req.body || {};
  const result = await startWithdrawal(req.user.id, { amount, holderName, method, accountNumber, phone });
  res.status(201).json({ ...result, wallet: walletSummary(req.user.id) });
});

router.post('/wallet/withdrawal/:id/sync', async (req, res) => {
  const result = await syncWithdrawal(Number(req.params.id), req.user.id);
  res.json({ ...result, wallet: walletSummary(req.user.id) });
});

router.get('/wallet/deposits', (req, res) => {
  res.json({ items: listUserDeposits(req.user.id) });
});

router.get('/wallet/withdrawals', (req, res) => {
  res.json({ items: listUserWithdrawals(req.user.id) });
});

router.get('/wallet/payout-account', (req, res) => {
  res.json({ account: getPayoutAccount(req.user.id) });
});

router.put('/wallet/payout-account', (req, res) => {
  const { holderName, method, walletNumber, phone } = req.body || {};
  const account = savePayoutAccount(req.user.id, { holderName, method, walletNumber, phone });
  res.json({ account });
});

router.get('/team', (req, res) => {
  res.json(teamOverview(req.user.id));
});

router.get('/team/level/:level', (req, res) => {
  const level = Number(req.params.level);
  if (!Number.isInteger(level) || level < 1 || level > 4) throw new ApiError(400, 'Niveau d’équipe invalide.', 'INVALID_LEVEL');
  res.json({ level, members: teamLevel(req.user.id, level) });
});

router.get('/notifications', (req, res) => {
  const items = all('SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 60', [
    req.user.id,
  ]).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    read: Boolean(row.read_at),
    createdAt: row.created_at,
  }));
  res.json({ items });
});

router.post('/notifications/:id/read', (req, res) => {
  run('UPDATE notifications SET read_at = ? WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [
    new Date().toISOString(),
    Number(req.params.id),
    req.user.id,
  ]);
  res.json({ ok: true });
});

router.post('/notifications/read-all', (req, res) => {
  run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [new Date().toISOString(), req.user.id]);
  res.json({ ok: true });
});

router.get('/bonus', (req, res) => {
  accrueEarnings(req.user.id);
  res.json(bonusStatus(req.user.id));
});

router.post('/bonus/claim', (req, res) => {
  res.status(201).json(claimDailyBonus(req.user.id));
});

router.post('/support', (req, res) => {
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  if (subject.length < 3) throw new ApiError(400, 'Précisez le sujet de votre demande.', 'INVALID_SUBJECT');
  if (message.length < 10) throw new ApiError(400, 'Votre message doit contenir au moins 10 caractères.', 'INVALID_MESSAGE');
  if (message.length > 1200) throw new ApiError(400, 'Message trop long (1200 caractères maximum).', 'INVALID_MESSAGE');

  const admins = all("SELECT id FROM users WHERE role = 'admin'");
  const stamp = new Date().toISOString();
  for (const admin of admins) {
    insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (?, ?, ?, ?, ?)', [
      admin.id,
      `Service client — ${subject}`,
      `${req.user.full_name} (${req.user.public_id}) : ${message}`,
      'support',
      stamp,
    ]);
  }
  logActivity(req.user.id, 'support', 'Message au service client', subject, 0);
  notify(req.user.id, 'Message transmis', 'Le service client a reçu votre demande.', 'info');
  res.status(201).json({ ok: true, message: 'Votre demande a été transmise au service client.' });
});

router.patch('/me/profile', (req, res) => {
  const { fullName, email, phone } = req.body || {};
  const name = String(fullName || '').trim();
  if (name.length < 3) throw new ApiError(400, 'Le nom complet doit contenir au moins 3 caractères.', 'INVALID_NAME');
  const updates = [name, String(email || '').trim() || null];
  let sql = 'UPDATE users SET full_name = ?, email = ?';
  if (phone) {
    const normalized = String(phone).replace(/\D/g, '');
    if (!/^\d{8,15}$/.test(normalized)) throw new ApiError(400, 'Numéro de téléphone invalide.', 'INVALID_PHONE');
    const clash = get('SELECT id FROM users WHERE phone = ? AND id <> ?', [normalized, req.user.id]);
    if (clash) throw new ApiError(409, 'Ce numéro est déjà utilisé par un autre compte.', 'PHONE_TAKEN');
    sql += ', phone = ?';
    updates.push(normalized);
  }
  sql += ' WHERE id = ?';
  updates.push(req.user.id);
  run(sql, updates);
  logActivity(req.user.id, 'bonus', 'Profil mis à jour', 'Vos informations personnelles ont été modifiées', 0);
  notify(req.user.id, 'Profil mis à jour', 'Vos informations personnelles ont bien été enregistrées.', 'info');
  const user = get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: publicUser(user) });
});

router.post('/me/password', (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (!verifyPassword(currentPassword, req.user.password_hash)) {
    throw new ApiError(400, 'Le mot de passe actuel est incorrect.', 'BAD_PASSWORD');
  }
  if (String(newPassword || '').length < 6) throw new ApiError(400, 'Le nouveau mot de passe doit contenir au moins 6 caractères.', 'WEAK_PASSWORD');
  if (newPassword !== confirmPassword) throw new ApiError(400, 'Les mots de passe ne correspondent pas.', 'PASSWORD_MISMATCH');
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), req.user.id]);
  notify(req.user.id, 'Mot de passe modifié', 'Votre mot de passe a été mis à jour.', 'info');
  res.json({ ok: true });
});

export default router;
