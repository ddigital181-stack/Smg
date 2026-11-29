import express from 'express';
import { requireAdmin } from '../auth.mjs';
import { ApiError, recomputeVip, reviewDeposit, reviewWithdrawal } from '../engine.mjs';
import {
  INVESTOR_PROMOTION_KEY,
  all,
  get,
  getSetting,
  getTeamLevels,
  getVipTiers,
  insert,
  promoteInvestorAccounts,
  run,
  setSetting,
} from '../db.mjs';
import {
  PaymentConfigError,
  adminPaymentConfig,
  clearPaymentConfig,
  savePaymentConfig,
} from '../payments/config.mjs';
import { PaymentProviderError, testConnection } from '../payments/alphapay.mjs';

const router = express.Router();
router.use(requireAdmin);

router.get('/stats', (req, res) => {
  const one = (sql, params = []) => Number(get(sql, params)?.v || 0);
  res.json({
    users: one('SELECT COUNT(*) AS v FROM users'),
    activeUsers: one("SELECT COUNT(*) AS v FROM users WHERE is_blocked = 0 AND role = 'user'"),
    blockedUsers: one('SELECT COUNT(*) AS v FROM users WHERE is_blocked = 1'),
    balanceTotal: one('SELECT COALESCE(SUM(balance), 0) AS v FROM wallets'),
    deposited: one('SELECT COALESCE(SUM(total_deposited), 0) AS v FROM wallets'),
    withdrawn: one('SELECT COALESCE(SUM(total_withdrawn), 0) AS v FROM wallets'),
    earnings: one('SELECT COALESCE(SUM(total_earnings), 0) AS v FROM wallets'),
    machinesSold: one('SELECT COUNT(*) AS v FROM user_machines'),
    activeMachines: one("SELECT COUNT(*) AS v FROM user_machines WHERE status = 'active'"),
    pendingDeposits: one("SELECT COUNT(*) AS v FROM deposits WHERE status = 'pending'"),
    pendingWithdrawals: one("SELECT COUNT(*) AS v FROM withdrawals WHERE status = 'pending'"),
    transactions: one('SELECT COUNT(*) AS v FROM transactions'),
    turnover: one("SELECT COALESCE(SUM(ABS(amount)), 0) AS v FROM transactions WHERE type = 'purchase'"),
    admins: one("SELECT COUNT(*) AS v FROM users WHERE role = 'admin'"),
    investors: one(
      'SELECT COUNT(*) AS v FROM users WHERE total_invested > 0 OR EXISTS (SELECT 1 FROM user_machines m WHERE m.user_id = users.id)',
    ),
  });
});

router.get('/users', (req, res) => {
  const search = String(req.query.search || '').trim();
  const params = [];
  let sql = `SELECT u.*, w.balance, w.total_deposited, w.total_withdrawn, w.total_earnings,
      (SELECT COUNT(*) FROM teams t WHERE t.root_user_id = u.id) AS team_size
    FROM users u LEFT JOIN wallets w ON w.user_id = u.id`;
  if (search) {
    const digits = search.replace(/\D/g, '');
    const terms = new Set([search]);
    if (digits) {
      terms.add(digits);
      if (digits.length === 8) {
        terms.add(`0${digits}`);
        terms.add(`226${digits}`);
      }
      if (digits.length === 9 && digits.startsWith('0')) terms.add(digits.slice(1));
      if (digits.length === 11 && digits.startsWith('226')) terms.add(digits.slice(3));
    }
    const clauses = [];
    for (const term of terms) {
      clauses.push('u.full_name LIKE ? OR u.phone LIKE ? OR u.public_id LIKE ?');
      params.push(`%${term}%`, `%${term}%`, `%${term}%`);
    }
    sql += ` WHERE (${clauses.join(' OR ')})`;
  }
  sql += ' ORDER BY u.created_at DESC LIMIT 200';
  const items = all(sql, params).map((row) => ({
    id: row.id,
    publicId: row.public_id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    role: row.role,
    vipLevel: row.vip_level,
    isBlocked: Boolean(row.is_blocked),
    totalInvested: row.total_invested,
    teamSize: row.team_size,
    balance: row.balance || 0,
    totalDeposited: row.total_deposited || 0,
    totalWithdrawn: row.total_withdrawn || 0,
    totalEarnings: row.total_earnings || 0,
    createdAt: row.created_at,
  }));
  res.json({ items });
});

router.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const user = get('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) throw new ApiError(404, 'Utilisateur introuvable.', 'NOT_FOUND');
  const { isBlocked, vipLevel, role } = req.body || {};
  if (typeof isBlocked === 'boolean') {
    run('UPDATE users SET is_blocked = ? WHERE id = ?', [isBlocked ? 1 : 0, id]);
    if (isBlocked) run('DELETE FROM sessions WHERE user_id = ?', [id]);
  }
  if (Number.isInteger(vipLevel) && vipLevel >= 0 && vipLevel <= 5) {
    run('UPDATE users SET vip_level = ? WHERE id = ?', [vipLevel, id]);
  }
  if (role === 'admin' || role === 'user') {
    if (user.id === req.user.id && role === 'user') throw new ApiError(400, 'Vous ne pouvez pas retirer votre propre rôle administrateur.', 'SELF_DEMOTE');
    run('UPDATE users SET role = ? WHERE id = ?', [role, id]);
  }
  insert('INSERT INTO activities (user_id, category, title, description, amount, simulated, created_at) VALUES (?, ?, ?, ?, 0, 1, ?)', [
    id,
    'bonus',
    'Compte mis à jour',
    'Mise à jour effectuée par un administrateur',
    new Date().toISOString(),
  ]);
  res.json({ ok: true });
});

router.post('/users/:id/balance', (req, res) => {
  const id = Number(req.params.id);
  const amount = Math.round(Number((req.body || {}).amount));
  const note = String((req.body || {}).note || 'Ajustement administrateur').slice(0, 160);
  if (!Number.isFinite(amount) || amount === 0) throw new ApiError(400, 'Montant invalide.', 'INVALID_AMOUNT');
  const wallet = get('SELECT * FROM wallets WHERE user_id = ?', [id]);
  if (!wallet) throw new ApiError(404, 'Portefeuille introuvable.', 'NOT_FOUND');
  if (amount < 0 && wallet.balance + amount < 0) throw new ApiError(400, 'Le solde ne peut pas devenir négatif.', 'INSUFFICIENT_FUNDS');
  const stamp = new Date().toISOString();
  run('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?', [amount, stamp, id]);
  insert(
    `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
     VALUES (?, 'adjustment', ?, 'completed', ?, ?, 1, ?)`,
    [id, amount, `ADJ-${Date.now().toString(36).toUpperCase()}`, note, stamp],
  );
  insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (?, ?, ?, ?, ?)', [
    id,
    'Ajustement de solde',
    `${amount > 0 ? 'Crédit' : 'Débit'} de ${Math.abs(amount)} FCFA : ${note}`,
    'info',
    stamp,
  ]);
  res.json({ ok: true });
});

router.get('/machines', (req, res) => {
  const items = all('SELECT * FROM machines ORDER BY sort_order ASC, price ASC').map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    tier: row.tier,
    price: row.price,
    dailyIncome: row.daily_income,
    cycleDays: row.cycle_days,
    totalReturn: row.total_return,
    icon: row.icon,
    accent: row.accent,
    isActive: Boolean(row.is_active),
    sold: Number(get('SELECT COUNT(*) AS n FROM user_machines WHERE machine_id = ?', [row.id]).n),
  }));
  res.json({ items });
});

router.post('/machines', (req, res) => {
  const body = req.body || {};
  const code = String(body.code || '').trim().toUpperCase();
  const name = String(body.name || '').trim();
  const price = Math.round(Number(body.price));
  const dailyIncome = Math.round(Number(body.dailyIncome));
  const cycleDays = Math.round(Number(body.cycleDays));
  if (!/^[A-Z0-9]{1,8}$/.test(code)) throw new ApiError(400, 'Code machine invalide (ex. V7).', 'INVALID_CODE');
  if (name.length < 3) throw new ApiError(400, 'Nom de machine requis.', 'INVALID_NAME');
  if (!(price > 0) || !(dailyIncome > 0) || !(cycleDays > 0)) throw new ApiError(400, 'Prix, revenu et durée doivent être positifs.', 'INVALID_NUMBERS');
  if (get('SELECT id FROM machines WHERE code = ?', [code])) throw new ApiError(409, 'Ce code machine existe déjà.', 'CODE_TAKEN');
  const id = insert(
    `INSERT INTO machines (code, name, tier, price, daily_income, cycle_days, total_return, icon, accent, is_active, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [
      code,
      name,
      Math.round(Number(body.tier) || 0),
      price,
      dailyIncome,
      cycleDays,
      dailyIncome * cycleDays,
      String(body.icon || 'cpu'),
      String(body.accent || '#00D9F5'),
      99,
      new Date().toISOString(),
    ],
  );
  res.status(201).json({ id });
});

router.patch('/machines/:id', (req, res) => {
  const id = Number(req.params.id);
  const machine = get('SELECT * FROM machines WHERE id = ?', [id]);
  if (!machine) throw new ApiError(404, 'Machine introuvable.', 'NOT_FOUND');
  const body = req.body || {};
  const price = body.price !== undefined ? Math.round(Number(body.price)) : machine.price;
  const dailyIncome = body.dailyIncome !== undefined ? Math.round(Number(body.dailyIncome)) : machine.daily_income;
  const cycleDays = body.cycleDays !== undefined ? Math.round(Number(body.cycleDays)) : machine.cycle_days;
  if (!(price > 0) || !(dailyIncome > 0) || !(cycleDays > 0)) throw new ApiError(400, 'Valeurs invalides.', 'INVALID_NUMBERS');
  run(
    'UPDATE machines SET name = ?, price = ?, daily_income = ?, cycle_days = ?, total_return = ?, is_active = ? WHERE id = ?',
    [
      body.name !== undefined ? String(body.name).trim() : machine.name,
      price,
      dailyIncome,
      cycleDays,
      dailyIncome * cycleDays,
      body.isActive === undefined ? machine.is_active : body.isActive ? 1 : 0,
      id,
    ],
  );
  res.json({ ok: true });
});

router.get('/deposits', (req, res) => {
  const status = String(req.query.status || '');
  const params = [];
  let sql = `SELECT d.*, u.full_name, u.public_id FROM deposits d JOIN users u ON u.id = d.user_id`;
  if (status && status !== 'all') {
    sql += ' WHERE d.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY d.created_at DESC LIMIT 200';
  res.json({
    items: all(sql, params).map((row) => ({
      id: row.id,
      userId: row.user_id,
      userName: row.full_name,
      publicId: row.public_id,
      amount: row.amount,
      method: row.method,
      phone: row.phone,
      status: row.status,
      reference: row.reference,
      note: row.note,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
    })),
  });
});

router.post('/deposits/:id/review', (req, res) => {
  const action = (req.body || {}).action === 'reject' ? 'reject' : 'approve';
  const result = reviewDeposit(req.user.id, Number(req.params.id), action, (req.body || {}).note);
  res.json(result);
});

router.get('/withdrawals', (req, res) => {
  const status = String(req.query.status || '');
  const params = [];
  let sql = `SELECT w.*, u.full_name, u.public_id, u.phone AS user_phone FROM withdrawals w JOIN users u ON u.id = w.user_id`;
  if (status && status !== 'all') {
    sql += ' WHERE w.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY w.created_at DESC LIMIT 200';
  res.json({
    items: all(sql, params).map((row) => ({
      id: row.id,
      userId: row.user_id,
      userName: row.full_name,
      publicId: row.public_id,
      userPhone: row.user_phone,
      amount: row.amount,
      holderName: row.holder_name,
      method: row.method,
      accountNumber: row.account_number,
      phone: row.phone,
      status: row.status,
      reference: row.reference,
      note: row.note,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
    })),
  });
});

router.post('/withdrawals/:id/review', (req, res) => {
  const action = (req.body || {}).action === 'reject' ? 'reject' : 'approve';
  const result = reviewWithdrawal(req.user.id, Number(req.params.id), action, (req.body || {}).note);
  res.json(result);
});

router.get('/transactions', (req, res) => {
  const type = String(req.query.type || 'all');
  const search = String(req.query.search || '').trim();
  const params = [];
  let sql = 'SELECT t.*, u.full_name, u.public_id FROM transactions t JOIN users u ON u.id = t.user_id WHERE 1 = 1';
  if (type !== 'all') {
    sql += ' AND t.type = ?';
    params.push(type);
  }
  if (search) {
    sql += ' AND (u.full_name LIKE ? OR u.public_id LIKE ? OR t.reference LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY t.created_at DESC LIMIT 300';
  res.json({
    items: all(sql, params).map((row) => ({
      id: row.id,
      userName: row.full_name,
      publicId: row.public_id,
      type: row.type,
      amount: row.amount,
      status: row.status,
      reference: row.reference,
      description: row.description,
      simulated: Boolean(row.simulated),
      createdAt: row.created_at,
    })),
  });
});

router.get('/referrals', (req, res) => {
  const items = all(
    `SELECT r.level, r.rate, r.created_at, a.full_name AS referrer, a.public_id AS referrer_id, b.full_name AS referee, b.public_id AS referee_id
     FROM referrals r JOIN users a ON a.id = r.referrer_id JOIN users b ON b.id = r.referee_id
     ORDER BY r.created_at DESC LIMIT 200`,
  ).map((row) => ({
    level: row.level,
    rate: Math.round(row.rate * 100),
    referrer: row.referrer,
    referrerPublicId: row.referrer_id,
    referee: row.referee,
    refereePublicId: row.referee_id,
    createdAt: row.created_at,
  }));
  res.json({ items });
});

router.get('/notifications', (req, res) => {
  const items = all(
    'SELECT n.*, u.full_name, u.public_id FROM notifications n LEFT JOIN users u ON u.id = n.user_id ORDER BY n.created_at DESC LIMIT 120',
  ).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    target: row.user_id ? `${row.full_name} (${row.public_id})` : 'Tous les utilisateurs',
    createdAt: row.created_at,
  }));
  res.json({ items });
});

router.post('/notifications', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const message = String(body.body || '').trim();
  if (title.length < 3) throw new ApiError(400, 'Titre requis (3 caractères minimum).', 'INVALID_TITLE');
  if (message.length < 3) throw new ApiError(400, 'Message requis (3 caractères minimum).', 'INVALID_BODY');
  const stamp = new Date().toISOString();
  if (body.userId) {
    const target = get('SELECT id FROM users WHERE id = ?', [Number(body.userId)]);
    if (!target) throw new ApiError(404, 'Utilisateur introuvable.', 'NOT_FOUND');
    insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (?, ?, ?, ?, ?)', [
      target.id,
      title,
      message,
      String(body.kind || 'info'),
      stamp,
    ]);
  } else {
    insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (NULL, ?, ?, ?, ?)', [
      title,
      message,
      String(body.kind || 'info'),
      stamp,
    ]);
  }
  res.status(201).json({ ok: true });
});

router.get('/investors', (req, res) => {
  const items = all(
    `SELECT u.id, u.public_id, u.full_name, u.phone, u.role, u.vip_level, u.total_invested,
        (SELECT COUNT(*) FROM user_machines m WHERE m.user_id = u.id) AS machines
       FROM users u
      WHERE u.total_invested > 0 OR EXISTS (SELECT 1 FROM user_machines m WHERE m.user_id = u.id)
      ORDER BY u.total_invested DESC, u.created_at DESC LIMIT 200`,
  ).map((row) => ({
    id: row.id,
    publicId: row.public_id,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    vipLevel: row.vip_level,
    totalInvested: row.total_invested,
    machines: Number(row.machines),
  }));
  res.json({ promotedAt: getSetting(INVESTOR_PROMOTION_KEY), items });
});

router.post('/investors/promote', (req, res) => {
  const result = promoteInvestorAccounts({ force: true });
  res.json({
    count: result.promoted.length,
    promoted: result.promoted.map((row) => ({ publicId: row.public_id, fullName: row.full_name })),
  });
});

router.get('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = get(
    `SELECT u.*, w.balance, w.total_deposited, w.total_withdrawn, w.total_earnings,
        (SELECT COUNT(*) FROM teams t WHERE t.root_user_id = u.id) AS team_size
       FROM users u LEFT JOIN wallets w ON w.user_id = u.id WHERE u.id = ?`,
    [id],
  );
  if (!row) throw new ApiError(404, 'Utilisateur introuvable.', 'NOT_FOUND');
  const payout = get('SELECT * FROM payout_accounts WHERE user_id = ?', [id]);
  res.json({
    user: {
      id: row.id,
      publicId: row.public_id,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email,
      role: row.role,
      vipLevel: row.vip_level,
      isBlocked: Boolean(row.is_blocked),
      totalInvested: row.total_invested,
      teamSize: row.team_size,
      balance: row.balance || 0,
      totalDeposited: row.total_deposited || 0,
      totalWithdrawn: row.total_withdrawn || 0,
      totalEarnings: row.total_earnings || 0,
      createdAt: row.created_at,
    },
    machines: all('SELECT * FROM user_machines WHERE user_id = ? ORDER BY created_at DESC LIMIT 40', [id]).map(
      (machine) => ({
        id: machine.id,
        code: machine.code,
        name: machine.name,
        status: machine.status,
        earned: machine.earned,
        pricePaid: machine.price_paid,
        expiresAt: machine.expires_at,
      }),
    ),
    transactions: all('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 40', [id]).map(
      (tx) => ({
        id: tx.id,
        userName: row.full_name,
        publicId: row.public_id,
        type: tx.type,
        amount: tx.amount,
        status: tx.status,
        reference: tx.reference,
        description: tx.description,
        simulated: Boolean(tx.simulated),
        createdAt: tx.created_at,
      }),
    ),
    deposits: all('SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [id]).map(
      (deposit) => ({
        id: deposit.id,
        userName: row.full_name,
        publicId: row.public_id,
        amount: deposit.amount,
        method: deposit.method,
        phone: deposit.phone,
        status: deposit.status,
        reference: deposit.reference,
        note: deposit.note,
        createdAt: deposit.created_at,
      }),
    ),
    withdrawals: all('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [id]).map(
      (withdrawal) => ({
        id: withdrawal.id,
        userName: row.full_name,
        publicId: row.public_id,
        userPhone: row.phone,
        amount: withdrawal.amount,
        holderName: withdrawal.holder_name,
        method: withdrawal.method,
        accountNumber: withdrawal.account_number,
        phone: withdrawal.phone,
        status: withdrawal.status,
        reference: withdrawal.reference,
        note: withdrawal.note,
        createdAt: withdrawal.created_at,
      }),
    ),
    payoutAccount: payout
      ? {
          holderName: payout.holder_name,
          method: payout.method,
          walletNumber: payout.wallet_number,
          phone: payout.phone,
        }
      : null,
  });
});

router.get('/settings', (req, res) => {
  res.json({
    vipTiers: getVipTiers(),
    teamLevels: getTeamLevels(),
    investorsPromotedAt: getSetting(INVESTOR_PROMOTION_KEY),
    machines: Number(get('SELECT COUNT(*) AS n FROM machines').n),
  });
});

router.patch('/settings', (req, res) => {
  const body = req.body || {};
  if (Array.isArray(body.vipTiers)) {
    const mins = body.vipTiers
      .map((value) => Math.round(Number(value)))
      .filter((value) => Number.isFinite(value) && value >= 0);
    if (mins.length < 2) throw new ApiError(400, 'Au moins deux paliers VIP sont requis.', 'INVALID_TIERS');
    if (mins[0] !== 0) throw new ApiError(400, 'Le premier palier VIP doit démarrer à 0 FCFA.', 'INVALID_TIERS');
    for (let index = 1; index < mins.length; index += 1) {
      if (mins[index] <= mins[index - 1]) {
        throw new ApiError(400, 'Les seuils VIP doivent être strictement croissants.', 'INVALID_TIERS');
      }
    }
    setSetting('vip_tiers', JSON.stringify(mins));
    for (const user of all('SELECT id FROM users')) recomputeVip(user.id);
  }
  if (Array.isArray(body.teamLevels)) {
    const rates = body.teamLevels.map((value) => Number(value));
    if (rates.length < 1 || rates.length > 6) {
      throw new ApiError(400, 'Entre 1 et 6 niveaux de commission sont acceptés.', 'INVALID_RATES');
    }
    if (rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 0.5)) {
      throw new ApiError(400, 'Chaque commission doit être comprise entre 0 et 50 %.', 'INVALID_RATES');
    }
    setSetting('team_levels', JSON.stringify(rates));
  }
  res.json({ ok: true, vipTiers: getVipTiers(), teamLevels: getTeamLevels() });
});

/* ------------------------------------------------------------------ */
/* Configuration AlphaPay (paiements automatiques)                    */
/* ------------------------------------------------------------------ */

function withWebhookUrl(req, config) {
  const host = req.get('host') || '';
  const forwarded = String(req.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim();
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  // Une URL de webhook doit être publique et en HTTPS : le proxy interne peut
  // annoncer http, on normalise donc hors environnement local.
  const proto = isLocal ? forwarded || 'http' : 'https';
  return { ...config, webhookUrl: host ? `${proto}://${host}/api/payments/webhook` : null };
}

router.get('/payments/config', (req, res) => {
  res.json(withWebhookUrl(req, adminPaymentConfig()));
});

router.patch('/payments/config', (req, res) => {
  try {
    savePaymentConfig(req.body || {});
  } catch (error) {
    if (error instanceof PaymentConfigError) {
      throw new ApiError(400, error.message, error.code);
    }
    throw error;
  }
  res.json(withWebhookUrl(req, adminPaymentConfig()));
});

router.post('/payments/config/clear', (req, res) => {
  res.json(withWebhookUrl(req, clearPaymentConfig()));
});

router.post('/payments/test', async (req, res) => {
  try {
    const result = await testConnection();
    res.json(result);
  } catch (error) {
    if (error instanceof PaymentProviderError) {
      const status = error.code === 'NOT_CONFIGURED' ? 503 : 502;
      res.status(status).json({ error: error.message, code: error.code });
      return;
    }
    throw error;
  }
});

export default router;
