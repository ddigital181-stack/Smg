import crypto from 'node:crypto';
import { all, get, insert, run, tx, VIP_TIERS, TEAM_LEVELS, getVipTiers, getTeamLevels } from './db.mjs';
import { hashPassword, verifyPassword, publicUser } from './auth.mjs';

export class ApiError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const DAY = 86400000;

export function reference(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('226')) return digits.slice(3);
  if (digits.length === 9 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function ensureWallet(userId) {
  const existing = get('SELECT * FROM wallets WHERE user_id = ?', [userId]);
  if (existing) return existing;
  run(
    `INSERT INTO wallets (user_id, balance, total_deposited, total_withdrawn, total_earnings, energy, updated_at)
     VALUES (?, 0, 0, 0, 0, 0, ?)`,
    [userId, new Date().toISOString()],
  );
  return get('SELECT * FROM wallets WHERE user_id = ?', [userId]);
}

export function notify(userId, title, body, kind = 'info') {
  insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (?, ?, ?, ?, ?)', [
    userId,
    title,
    body,
    kind,
    new Date().toISOString(),
  ]);
}

export function logActivity(userId, category, title, description, amount = 0) {
  insert(
    'INSERT INTO activities (user_id, category, title, description, amount, simulated, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
    [userId, category, title, description, amount, new Date().toISOString()],
  );
}

export const COUNTRIES = [
  { code: 'BF', name: 'Burkina Faso' },
  { code: 'CI', name: "Côte d'Ivoire" },
  { code: 'SN', name: 'Sénégal' },
  { code: 'ML', name: 'Mali' },
  { code: 'NE', name: 'Niger' },
  { code: 'TG', name: 'Togo' },
  { code: 'BJ', name: 'Bénin' },
  { code: 'GN', name: 'Guinée' },
  { code: 'CM', name: 'Cameroun' },
  { code: 'GA', name: 'Gabon' },
  { code: 'CG', name: 'Congo-Brazzaville' },
  { code: 'CD', name: 'République démocratique du Congo' },
  { code: 'TD', name: 'Tchad' },
  { code: 'CF', name: 'République centrafricaine' },
  { code: 'GW', name: 'Guinée-Bissau' },
  { code: 'MR', name: 'Mauritanie' },
];

/** Valide le pays choisi à l'inscription (repli : Burkina Faso). */
export function normalizeCountry(code) {
  const value = String(code || '').trim().toUpperCase();
  return COUNTRIES.some((entry) => entry.code === value) ? value : 'BF';
}

export function vipInfo(totalInvested) {
  const tiers = getVipTiers();
  let current = tiers[0];
  let next = null;
  for (const tier of tiers) {
    if (totalInvested >= tier.min) current = tier;
    else if (!next) next = tier;
  }
  const span = next ? next.min - current.min : 0;
  const progress = next
    ? Math.min(100, Math.max(0, Math.round(((totalInvested - current.min) / Math.max(1, span)) * 100)))
    : 100;
  return {
    level: current.level,
    label: current.label,
    min: current.min,
    nextLabel: next ? next.label : null,
    nextMin: next ? next.min : null,
    remaining: next ? Math.max(0, next.min - totalInvested) : 0,
    progress,
  };
}

export function recomputeVip(userId) {
  const user = get('SELECT total_invested FROM users WHERE id = ?', [userId]);
  const info = vipInfo(user?.total_invested || 0);
  run('UPDATE users SET vip_level = ? WHERE id = ?', [info.level, userId]);
  return info;
}

/** Crédite les revenus simulés des machines actives (calcul serveur, idempotent par jour). */
export function accrueEarnings(userId) {
  const now = Date.now();
  const machines = all("SELECT * FROM user_machines WHERE user_id = ? AND status = 'active'", [userId]);
  let credited = 0;
  for (const machine of machines) {
    const last = new Date(machine.last_credited_at).getTime();
    const expires = new Date(machine.expires_at).getTime();
    const end = Math.min(now, expires);
    const days = Math.floor((end - last) / DAY);
    if (days > 0) {
      const remaining = machine.daily_income * machine.cycle_days - machine.earned;
      const amount = Math.max(0, Math.min(days * machine.daily_income, remaining));
      run('UPDATE user_machines SET last_credited_at = ?, earned = earned + ? WHERE id = ?', [
        new Date(last + days * DAY).toISOString(),
        amount,
        machine.id,
      ]);
      credited += amount;
    }
    if (now >= expires) run("UPDATE user_machines SET status = 'completed' WHERE id = ?", [machine.id]);
  }
  if (credited > 0) {
    const stamp = new Date().toISOString();
    tx(() => {
      ensureWallet(userId);
      run('UPDATE wallets SET balance = balance + ?, total_earnings = total_earnings + ?, updated_at = ? WHERE user_id = ?', [
        credited,
        credited,
        stamp,
        userId,
      ]);
      insert(
        `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
         VALUES (?, 'earning', ?, 'completed', ?, ?, 1, ?)`,
        [userId, credited, reference('ERN'), 'Revenus journaliers des machines actives (simulation)', stamp],
      );
      logActivity(userId, 'earning', 'Revenus quotidiens', 'Crédit automatique des machines actives (simulé)', credited);
    });
  }
  return credited;
}

function todayStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export function walletSummary(userId) {
  const wallet = ensureWallet(userId);
  const today = get(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND type = 'earning' AND created_at >= ?",
    [userId, todayStart()],
  );
  const activeMachines = Number(
    get("SELECT COUNT(*) AS n FROM user_machines WHERE user_id = ? AND status = 'active'", [userId]).n,
  );
  return {
    balance: wallet.balance,
    totalDeposited: wallet.total_deposited,
    totalWithdrawn: wallet.total_withdrawn,
    totalEarnings: wallet.total_earnings,
    energy: wallet.energy,
    todayEarnings: Number(today.total),
    activeMachines,
  };
}

export function registerUser({ fullName, phone, password, confirmPassword, referralCode, country }) {
  const name = String(fullName || '').trim();
  const normalized = normalizePhone(phone);
  const code = String(referralCode || '').trim().toUpperCase();
  const countryCode = normalizeCountry(country);

  if (name.length < 3) throw new ApiError(400, 'Le nom complet doit contenir au moins 3 caractères.', 'INVALID_NAME');
  if (!/^\d{8,15}$/.test(normalized)) throw new ApiError(400, 'Numéro de téléphone invalide (8 à 15 chiffres).', 'INVALID_PHONE');
  if (String(password || '').length < 6) throw new ApiError(400, 'Le mot de passe doit contenir au moins 6 caractères.', 'WEAK_PASSWORD');
  if (password !== confirmPassword) throw new ApiError(400, 'Les mots de passe ne correspondent pas.', 'PASSWORD_MISMATCH');
  if (get('SELECT id FROM users WHERE phone = ?', [normalized])) {
    throw new ApiError(409, 'Ce numéro de téléphone est déjà enregistré.', 'PHONE_TAKEN');
  }

  let referrer = null;
  if (code) {
    referrer = get('SELECT * FROM users WHERE referral_code = ?', [code]);
    if (!referrer) throw new ApiError(400, 'Code de parrainage introuvable.', 'INVALID_REFERRAL');
  }

  const now = new Date().toISOString();
  let userId = 0;
  tx(() => {
    let publicId = '';
    do {
      publicId = `SMG${String(Math.floor(Math.random() * 900000) + 100000)}`;
    } while (get('SELECT id FROM users WHERE public_id = ?', [publicId]));

    let referral = '';
    do {
      referral = crypto.randomBytes(3).toString('hex').toUpperCase();
    } while (get('SELECT id FROM users WHERE referral_code = ?', [referral]));

    userId = insert(
      `INSERT INTO users (public_id, full_name, phone, password_hash, role, vip_level, referral_code, referred_by, total_invested, country, created_at)
       VALUES (?, ?, ?, ?, 'user', 0, ?, ?, 0, ?, ?)`,
      [publicId, name, normalized, hashPassword(password), referral, referrer ? referrer.id : null, countryCode, now],
    );

    run(
      `INSERT INTO wallets (user_id, balance, total_deposited, total_withdrawn, total_earnings, energy, updated_at)
       VALUES (?, 5000, 0, 0, 0, 0, ?)`,
      [userId, now],
    );

    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
       VALUES (?, 'bonus', 5000, 'completed', ?, ?, 1, ?)`,
      [userId, reference('BON'), 'Bonus de bienvenue — crédit de démonstration (simulé)', now],
    );
    logActivity(userId, 'bonus', 'Bonus de bienvenue', 'Crédit de démonstration offert à l’inscription (simulé)', 5000);

    if (referrer) {
      const levels = getTeamLevels();
      let parent = referrer;
      let level = 1;
      while (parent && level <= levels.length) {
        const rate = levels[level - 1].rate;
        insert('INSERT INTO teams (root_user_id, member_id, level, created_at) VALUES (?, ?, ?, ?)', [
          parent.id,
          userId,
          level,
          now,
        ]);
        insert('INSERT INTO referrals (referrer_id, referee_id, level, rate, created_at) VALUES (?, ?, ?, ?, ?)', [
          parent.id,
          userId,
          level,
          rate,
          now,
        ]);
        notify(parent.id, 'Nouveau filleul', `${name} a rejoint votre équipe (niveau ${levels[level - 1].label}).`, 'team');
        parent = parent.referred_by ? get('SELECT * FROM users WHERE id = ?', [parent.referred_by]) : null;
        level += 1;
      }
    }

    notify(
      userId,
      'Bienvenue sur SMG',
      'Votre compte est actif. Les machines virtuelles, revenus et paiements de cette plateforme sont simulés à des fins de démonstration.',
      'info',
    );
  });

  return get('SELECT * FROM users WHERE id = ?', [userId]);
}

export function authenticate({ phone, password }) {
  const raw = String(phone || '').trim();
  const normalized = normalizePhone(raw);
  const digits = raw.replace(/\D/g, '');
  const candidates = [...new Set([normalized, digits, normalized && `0${normalized}`, normalized && `226${normalized}`].filter(Boolean))];
  let user = null;
  for (const candidate of candidates) {
    user = get('SELECT * FROM users WHERE phone = ?', [candidate]);
    if (user) break;
  }
  if (!user) {
    const key = raw.toUpperCase().replace(/[\s-]/g, '');
    const publicId = key.startsWith('SMG') ? key : `SMG${key}`;
    if (/^SMG[0-9A-Z]+$/.test(publicId)) {
      user = get('SELECT * FROM users WHERE UPPER(public_id) = ?', [publicId]);
    }
  }
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new ApiError(401, 'Numéro de téléphone ou mot de passe incorrect.', 'BAD_CREDENTIALS');
  }
  if (user.is_blocked) throw new ApiError(403, 'Ce compte est suspendu. Contactez le service client.', 'BLOCKED');
  return user;
}

export function listMachines(includeInactive = false) {
  const rows = all(
    `SELECT * FROM machines ${includeInactive ? '' : 'WHERE is_active = 1'} ORDER BY sort_order ASC, price ASC`,
  );
  return rows.map((machine) => ({
    id: machine.id,
    code: machine.code,
    name: machine.name,
    tier: machine.tier,
    price: machine.price,
    dailyIncome: machine.daily_income,
    cycleDays: machine.cycle_days,
    totalReturn: machine.total_return,
    yieldPercent: Number(((machine.daily_income * machine.cycle_days - machine.price) / machine.price) * 100).toFixed(1),
    dailyRate: Number(((machine.daily_income / machine.price) * 100).toFixed(2)),
    icon: machine.icon,
    accent: machine.accent,
    isActive: Boolean(machine.is_active),
  }));
}

export function purchaseMachine(userId, machineId, idempotencyKey) {
  const key = String(idempotencyKey || '').slice(0, 80);
  if (!key) throw new ApiError(400, 'Clé de transaction manquante.', 'MISSING_KEY');

  const previous = get('SELECT * FROM transactions WHERE idempotency_key = ?', [key]);
  if (previous) {
    return { transactionId: previous.id, reference: previous.reference, replayed: true };
  }

  const machine = get('SELECT * FROM machines WHERE id = ? AND is_active = 1', [machineId]);
  if (!machine) throw new ApiError(404, 'Machine introuvable ou indisponible.', 'MACHINE_NOT_FOUND');

  const wallet = ensureWallet(userId);
  if (wallet.balance < machine.price) {
    throw new ApiError(400, 'Solde insuffisant pour cet achat. Rechargez votre portefeuille.', 'INSUFFICIENT_FUNDS');
  }

  const now = new Date();
  const stamp = now.toISOString();
  const expires = new Date(now.getTime() + machine.cycle_days * DAY).toISOString();
  const ref = reference('PUR');

  let machineInstanceId = 0;
  tx(() => {
    const updated = run(
      'UPDATE wallets SET balance = balance - ?, updated_at = ? WHERE user_id = ? AND balance >= ?',
      [machine.price, stamp, userId, machine.price],
    );
    if (updated !== 1) throw new ApiError(400, 'Solde insuffisant pour cet achat.', 'INSUFFICIENT_FUNDS');

    machineInstanceId = insert(
      `INSERT INTO user_machines (user_id, machine_id, code, name, price_paid, daily_income, cycle_days, started_at, expires_at, last_credited_at, earned, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?)`,
      [userId, machine.id, machine.code, machine.name, machine.price, machine.daily_income, machine.cycle_days, stamp, expires, stamp, stamp],
    );

    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, idempotency_key, created_at)
       VALUES (?, 'purchase', ?, 'completed', ?, ?, 1, ?, ?)`,
      [userId, -machine.price, ref, `Achat machine ${machine.code} — ${machine.name} (simulé)`, key, stamp],
    );
    logActivity(userId, 'purchase', `Achat ${machine.code}`, `${machine.name} activée pour ${machine.cycle_days} jours (simulé)`, -machine.price);

    run('UPDATE users SET total_invested = total_invested + ? WHERE id = ?', [machine.price, userId]);

    const levels = getTeamLevels();
    let ancestor = get('SELECT referred_by FROM users WHERE id = ?', [userId]).referred_by;
    let level = 1;
    while (ancestor && level <= levels.length) {
      const rate = levels[level - 1].rate;
      const commission = Math.round(machine.price * rate);
      if (commission > 0) {
        ensureWallet(ancestor);
        run('UPDATE wallets SET balance = balance + ?, total_earnings = total_earnings + ?, updated_at = ? WHERE user_id = ?', [
          commission,
          commission,
          stamp,
          ancestor,
        ]);
        insert(
          `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
           VALUES (?, 'referral', ?, 'completed', ?, ?, 1, ?)`,
          [ancestor, commission, reference('REF'), `Commission niveau ${levels[level - 1].label} (simulée)`, stamp],
        );
        logActivity(ancestor, 'referral', `Commission niveau ${levels[level - 1].label}`, 'Commission de parrainage (simulée)', commission);
        notify(ancestor, 'Commission de parrainage', `Vous avez reçu ${commission} FCFA (niveau ${levels[level - 1].label}).`, 'bonus');
      }
      ancestor = get('SELECT referred_by FROM users WHERE id = ?', [ancestor]).referred_by;
      level += 1;
    }

    recomputeVip(userId);
  });

  const vip = recomputeVip(userId);
  notify(userId, 'Machine activée', `${machine.code} — ${machine.name} est active. Revenu simulé : ${machine.daily_income} FCFA/jour.`, 'machine');

  return { machineInstanceId, reference: ref, vip };
}

export function listUserMachines(userId) {
  const rows = all('SELECT * FROM user_machines WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  const now = Date.now();
  return rows.map((machine) => {
    const expires = new Date(machine.expires_at).getTime();
    return {
      id: machine.id,
      code: machine.code,
      name: machine.name,
      pricePaid: machine.price_paid,
      dailyIncome: machine.daily_income,
      cycleDays: machine.cycle_days,
      startedAt: machine.started_at,
      expiresAt: machine.expires_at,
      earned: machine.earned,
      status: machine.status,
      daysLeft: Math.max(0, Math.ceil((expires - now) / DAY)),
      progress: Math.min(100, Math.round(((now - new Date(machine.started_at).getTime()) / (expires - new Date(machine.started_at).getTime())) * 100)),
    };
  });
}

const DEPOSIT_METHODS = ['orange_money', 'moov_money', 'wave', 'virement'];
const WITHDRAW_METHODS = ['orange_money', 'moov_money', 'wave', 'virement'];

export function createDeposit(userId, { amount, method, phone }) {
  const value = Math.round(Number(amount));
  if (!Number.isFinite(value) || value < 500) throw new ApiError(400, 'Le montant minimum de recharge est de 500 FCFA.', 'INVALID_AMOUNT');
  if (value > 5000000) throw new ApiError(400, 'Le montant maximum par recharge est de 5 000 000 FCFA.', 'INVALID_AMOUNT');
  if (!DEPOSIT_METHODS.includes(method)) throw new ApiError(400, 'Moyen de paiement non supporté.', 'INVALID_METHOD');
  const normalized = normalizePhone(phone);
  if (!/^\d{8,15}$/.test(normalized)) throw new ApiError(400, 'Numéro de paiement invalide.', 'INVALID_PHONE');

  const ref = reference('DEP');
  const stamp = new Date().toISOString();
  tx(() => {
    insert(
      `INSERT INTO deposits (user_id, amount, method, phone, status, reference, note, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [userId, value, method, normalized, ref, 'Demande simulée — validation administrateur requise', stamp],
    );
    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
       VALUES (?, 'deposit', ?, 'pending', ?, ?, 1, ?)`,
      [userId, value, ref, `Recharge ${value} FCFA via ${method} (simulée, en attente)`, stamp],
    );
    logActivity(userId, 'deposit', 'Demande de recharge', `Recharge de ${value} FCFA en attente de validation (simulée)`, value);
    notify(userId, 'Recharge en attente', `Votre demande de recharge de ${value} FCFA est enregistrée et attend la validation d'un administrateur.`, 'deposit');
  });
  return { reference: ref, amount: value, status: 'pending' };
}

export function reviewDeposit(adminId, depositId, action, note) {
  const deposit = get('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!deposit) throw new ApiError(404, 'Recharge introuvable.', 'NOT_FOUND');
  if (deposit.status !== 'pending') throw new ApiError(409, 'Cette recharge a déjà été traitée.', 'ALREADY_REVIEWED');

  const stamp = new Date().toISOString();
  tx(() => {
    if (action === 'approve') {
      ensureWallet(deposit.user_id);
      run('UPDATE wallets SET balance = balance + ?, total_deposited = total_deposited + ?, updated_at = ? WHERE user_id = ?', [
        deposit.amount,
        deposit.amount,
        stamp,
        deposit.user_id,
      ]);
      run("UPDATE deposits SET status = 'approved', reviewed_at = ?, reviewed_by = ?, note = ? WHERE id = ?", [
        stamp,
        adminId,
        note || null,
        deposit.id,
      ]);
      run("UPDATE transactions SET status = 'completed' WHERE reference = ?", [deposit.reference]);
      logActivity(deposit.user_id, 'deposit', 'Recharge validée', `Recharge de ${deposit.amount} FCFA créditée (simulée)`, deposit.amount);
      notify(deposit.user_id, 'Recharge validée', `Votre recharge de ${deposit.amount} FCFA a été créditée sur votre portefeuille.`, 'deposit');
    } else {
      run("UPDATE deposits SET status = 'rejected', reviewed_at = ?, reviewed_by = ?, note = ? WHERE id = ?", [
        stamp,
        adminId,
        note || 'Demande refusée',
        deposit.id,
      ]);
      run("UPDATE transactions SET status = 'rejected' WHERE reference = ?", [deposit.reference]);
      notify(deposit.user_id, 'Recharge refusée', `Votre demande de recharge de ${deposit.amount} FCFA a été refusée.`, 'deposit');
    }
  });
  return { status: action === 'approve' ? 'approved' : 'rejected' };
}

export function createWithdrawal(userId, { amount, holderName, method, accountNumber, phone }) {
  const value = Math.round(Number(amount));
  if (!Number.isFinite(value) || value < 1000) throw new ApiError(400, 'Le retrait minimum est de 1 000 FCFA.', 'INVALID_AMOUNT');
  const name = String(holderName || '').trim();
  if (name.length < 3) throw new ApiError(400, 'Le nom du titulaire est requis.', 'INVALID_HOLDER');
  if (!WITHDRAW_METHODS.includes(method)) throw new ApiError(400, 'Mode de retrait non supporté.', 'INVALID_METHOD');
  const account = normalizePhone(accountNumber);
  if (!/^\d{8,15}$/.test(account)) throw new ApiError(400, 'Numéro de portefeuille ou de compte invalide.', 'INVALID_ACCOUNT');
  const normalized = normalizePhone(phone);
  if (!/^\d{8,15}$/.test(normalized)) throw new ApiError(400, 'Numéro de téléphone invalide.', 'INVALID_PHONE');

  const clash = get(
    'SELECT user_id FROM payout_accounts WHERE method = ? AND wallet_number = ? AND user_id <> ?',
    [method, account, userId],
  );
  if (clash) throw new ApiError(409, 'Ce numéro est déjà associé à un autre compte utilisateur.', 'ACCOUNT_TAKEN');

  const wallet = ensureWallet(userId);
  if (wallet.balance < value) throw new ApiError(400, 'Solde insuffisant pour ce retrait.', 'INSUFFICIENT_FUNDS');

  const ref = reference('WDR');
  const stamp = new Date().toISOString();
  tx(() => {
    const updated = run('UPDATE wallets SET balance = balance - ?, updated_at = ? WHERE user_id = ? AND balance >= ?', [
      value,
      stamp,
      userId,
      value,
    ]);
    if (updated !== 1) throw new ApiError(400, 'Solde insuffisant pour ce retrait.', 'INSUFFICIENT_FUNDS');

    insert(
      `INSERT INTO withdrawals (user_id, amount, holder_name, method, account_number, phone, status, reference, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [userId, value, name, method, account, normalized, ref, 'Demande simulée — validation administrateur requise', stamp],
    );
    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
       VALUES (?, 'withdrawal', ?, 'pending', ?, ?, 1, ?)`,
      [userId, -value, ref, `Retrait ${value} FCFA via ${method} (simulé, en attente)`, stamp],
    );
    logActivity(userId, 'withdrawal', 'Demande de retrait', `Retrait de ${value} FCFA en attente de validation (simulé)`, -value);

    const account1 = get('SELECT id FROM payout_accounts WHERE user_id = ?', [userId]);
    if (account1) {
      run('UPDATE payout_accounts SET holder_name = ?, method = ?, wallet_number = ?, phone = ?, updated_at = ? WHERE user_id = ?', [
        name,
        method,
        account,
        normalized,
        stamp,
        userId,
      ]);
    } else {
      insert(
        'INSERT INTO payout_accounts (user_id, holder_name, method, wallet_number, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, name, method, account, normalized, stamp, stamp],
      );
    }
    notify(userId, 'Retrait en attente', `Votre demande de retrait de ${value} FCFA est en cours de traitement.`, 'withdrawal');
  });
  return { reference: ref, amount: value, status: 'pending' };
}

export function reviewWithdrawal(adminId, withdrawalId, action, note) {
  const withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
  if (!withdrawal) throw new ApiError(404, 'Retrait introuvable.', 'NOT_FOUND');
  if (withdrawal.status !== 'pending') throw new ApiError(409, 'Ce retrait a déjà été traité.', 'ALREADY_REVIEWED');

  const stamp = new Date().toISOString();
  tx(() => {
    if (action === 'approve') {
      run('UPDATE wallets SET total_withdrawn = total_withdrawn + ?, updated_at = ? WHERE user_id = ?', [
        withdrawal.amount,
        stamp,
        withdrawal.user_id,
      ]);
      run("UPDATE withdrawals SET status = 'paid', reviewed_at = ?, reviewed_by = ?, note = ? WHERE id = ?", [
        stamp,
        adminId,
        note || null,
        withdrawal.id,
      ]);
      run("UPDATE transactions SET status = 'completed' WHERE reference = ?", [withdrawal.reference]);
      logActivity(withdrawal.user_id, 'withdrawal', 'Retrait payé', `Retrait de ${withdrawal.amount} FCFA validé (simulé)`, -withdrawal.amount);
      notify(withdrawal.user_id, 'Retrait validé', `Votre retrait de ${withdrawal.amount} FCFA a été validé.`, 'withdrawal');
    } else {
      ensureWallet(withdrawal.user_id);
      run('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?', [
        withdrawal.amount,
        stamp,
        withdrawal.user_id,
      ]);
      run("UPDATE withdrawals SET status = 'rejected', reviewed_at = ?, reviewed_by = ?, note = ? WHERE id = ?", [
        stamp,
        adminId,
        note || 'Demande refusée',
        withdrawal.id,
      ]);
      run("UPDATE transactions SET status = 'rejected' WHERE reference = ?", [withdrawal.reference]);
      logActivity(withdrawal.user_id, 'withdrawal', 'Retrait refusé', `Montant de ${withdrawal.amount} FCFA recrédité`, withdrawal.amount);
      notify(withdrawal.user_id, 'Retrait refusé', `Votre retrait de ${withdrawal.amount} FCFA a été refusé et le montant recrédité.`, 'withdrawal');
    }
  });
  return { status: action === 'approve' ? 'paid' : 'rejected' };
}

export function listTransactions(userId, { type, from, to, limit = 200 } = {}) {
  const params = [userId];
  let sql = 'SELECT * FROM transactions WHERE user_id = ?';
  if (type && type !== 'all') {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (from) {
    sql += ' AND created_at >= ?';
    params.push(new Date(from).toISOString());
  }
  if (to) {
    sql += ' AND created_at <= ?';
    params.push(new Date(new Date(to).getTime() + DAY).toISOString());
  }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit) || 200);
  return all(sql, params).map((row) => ({
    id: row.id,
    type: row.type,
    amount: row.amount,
    status: row.status,
    reference: row.reference,
    description: row.description,
    simulated: Boolean(row.simulated),
    createdAt: row.created_at,
  }));
}

export function listActivities(userId, { category, from, to, limit = 100 } = {}) {
  const params = [userId];
  let sql = 'SELECT * FROM activities WHERE user_id = ?';
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (from) {
    sql += ' AND created_at >= ?';
    params.push(new Date(from).toISOString());
  }
  if (to) {
    sql += ' AND created_at <= ?';
    params.push(new Date(new Date(to).getTime() + DAY).toISOString());
  }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit) || 100);
  return all(sql, params).map((row) => ({
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    amount: row.amount,
    simulated: Boolean(row.simulated),
    createdAt: row.created_at,
  }));
}

export function chartLast7Days(userId) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(today.getTime() - i * DAY);
    days.push({
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''),
      amount: 0,
    });
  }
  const rows = all(
    "SELECT substr(created_at, 1, 10) AS day, SUM(amount) AS total FROM transactions WHERE user_id = ? AND type = 'earning' AND created_at >= ? GROUP BY day",
    [userId, new Date(today.getTime() - 7 * DAY).toISOString()],
  );
  for (const row of rows) {
    const entry = days.find((day) => day.key === row.day);
    if (entry) entry.amount = Number(row.total) || 0;
  }
  return days;
}

export function dashboard(userId) {
  accrueEarnings(userId);
  const user = get('SELECT * FROM users WHERE id = ?', [userId]);
  const wallet = walletSummary(userId);
  const vip = vipInfo(user.total_invested);
  const teamSize = Number(get('SELECT COUNT(*) AS n FROM teams WHERE root_user_id = ?', [userId]).n);
  const vipMembers = Number(
    get('SELECT COUNT(*) AS n FROM teams t JOIN users u ON u.id = t.member_id WHERE t.root_user_id = ? AND u.vip_level > 0', [userId]).n,
  );
  const teamEarnings = Number(
    get("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND type = 'referral'", [userId]).total,
  );
  const notifications = all(
    'SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 6',
    [userId],
  ).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    read: Boolean(row.read_at),
    createdAt: row.created_at,
  }));
  const unread = Number(
    get('SELECT COUNT(*) AS n FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND read_at IS NULL', [userId]).n,
  );

  return {
    user: publicUser(user),
    wallet,
    vip,
    stats: {
      teamSize,
      vipMembers,
      teamEarnings,
      activeMachines: wallet.activeMachines,
      totalMachines: Number(get('SELECT COUNT(*) AS n FROM user_machines WHERE user_id = ?', [userId]).n),
      unreadNotifications: unread,
    },
    notifications,
    activities: listActivities(userId, { limit: 6 }),
    chart: chartLast7Days(userId),
  };
}

export function teamOverview(userId) {
  const user = get('SELECT * FROM users WHERE id = ?', [userId]);
  const levels = getTeamLevels().map((level) => {
    const count = Number(
      get('SELECT COUNT(*) AS n FROM teams WHERE root_user_id = ? AND level = ?', [userId, level.level]).n,
    );
    const vipCount = Number(
      get(
        'SELECT COUNT(*) AS n FROM teams t JOIN users u ON u.id = t.member_id WHERE t.root_user_id = ? AND t.level = ? AND u.vip_level > 0',
        [userId, level.level],
      ).n,
    );
    const earnings = Number(
      get('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND type = ?', [
        userId,
        'referral',
      ]).total,
    );
    return { level: level.level, label: level.label, rate: Math.round(level.rate * 100), count, vipCount, earnings };
  });
  const totalMembers = levels.reduce((sum, level) => sum + level.count, 0);
  const vipMembers = Number(
    get('SELECT COUNT(*) AS n FROM teams t JOIN users u ON u.id = t.member_id WHERE t.root_user_id = ? AND u.vip_level > 0', [userId]).n,
  );
  const teamEarnings = Number(
    get("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND type = 'referral'", [userId]).total,
  );

  return {
    referralCode: user.referral_code,
    stats: { totalMembers, vipMembers, teamEarnings },
    levels,
    members: all(
      `SELECT u.public_id, u.full_name, u.vip_level, u.created_at, t.level, u.total_invested
       FROM teams t JOIN users u ON u.id = t.member_id
       WHERE t.root_user_id = ? ORDER BY t.level ASC, u.created_at DESC LIMIT 200`,
      [userId],
    ).map((row) => ({
      publicId: row.public_id,
      fullName: row.full_name,
      vipLevel: row.vip_level,
      level: row.level,
      levelLabel: getTeamLevels()[row.level - 1]?.label || '-',
      totalInvested: row.total_invested,
      joinedAt: row.created_at,
    })),
  };
}

export function teamLevel(userId, level) {
  const rows = all(
    `SELECT u.public_id, u.full_name, u.vip_level, u.created_at, u.total_invested
     FROM teams t JOIN users u ON u.id = t.member_id
     WHERE t.root_user_id = ? AND t.level = ? ORDER BY u.created_at DESC LIMIT 200`,
    [userId, level],
  );
  return rows.map((row) => ({
    publicId: row.public_id,
    fullName: row.full_name,
    vipLevel: row.vip_level,
    totalInvested: row.total_invested,
    joinedAt: row.created_at,
  }));
}

export function getPayoutAccount(userId) {
  const row = get('SELECT * FROM payout_accounts WHERE user_id = ?', [userId]);
  if (!row) return null;
  return {
    holderName: row.holder_name,
    method: row.method,
    walletNumber: row.wallet_number,
    phone: row.phone,
    updatedAt: row.updated_at,
  };
}

export function savePayoutAccount(userId, { holderName, method, walletNumber, phone }) {
  const name = String(holderName || '').trim();
  if (name.length < 3) throw new ApiError(400, 'Le nom du titulaire est requis.', 'INVALID_HOLDER');
  if (!WITHDRAW_METHODS.includes(method)) throw new ApiError(400, 'Mode de retrait non supporté.', 'INVALID_METHOD');
  const account = normalizePhone(walletNumber);
  if (!/^\d{8,15}$/.test(account)) throw new ApiError(400, 'Numéro de portefeuille invalide.', 'INVALID_ACCOUNT');
  const normalized = normalizePhone(phone);
  if (!/^\d{8,15}$/.test(normalized)) throw new ApiError(400, 'Numéro de téléphone invalide.', 'INVALID_PHONE');

  const clash = get('SELECT user_id FROM payout_accounts WHERE method = ? AND wallet_number = ? AND user_id <> ?', [
    method,
    account,
    userId,
  ]);
  if (clash) throw new ApiError(409, 'Ce numéro est déjà associé à un autre compte utilisateur.', 'ACCOUNT_TAKEN');

  const stamp = new Date().toISOString();
  const existing = get('SELECT id FROM payout_accounts WHERE user_id = ?', [userId]);
  if (existing) {
    run(
      'UPDATE payout_accounts SET holder_name = ?, method = ?, wallet_number = ?, phone = ?, updated_at = ? WHERE user_id = ?',
      [name, method, account, normalized, stamp, userId],
    );
  } else {
    insert(
      'INSERT INTO payout_accounts (user_id, holder_name, method, wallet_number, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, name, method, account, normalized, stamp, stamp],
    );
  }
  notify(userId, 'Compte de retrait enregistré', 'Vos coordonnées de retrait ont été mises à jour.', 'info');
  return getPayoutAccount(userId);
}

export function listUserDeposits(userId) {
  return all('SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [userId]).map((row) => ({
    id: row.id,
    amount: row.amount,
    method: row.method,
    phone: row.phone,
    status: row.status,
    reference: row.reference,
    note: row.note,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    provider: row.provider,
    providerStatus: row.provider_status,
    paymentUrl: row.payment_url,
    providerError: row.provider_error,
  }));
}

export function listUserWithdrawals(userId) {
  return all('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [userId]).map((row) => ({
    id: row.id,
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
    provider: row.provider,
    providerStatus: row.provider_status,
    providerError: row.provider_error,
  }));
}

export function ensureAdminUser() {
  const phone = String(process.env.ADMIN_PHONE || '22670000000').replace(/\D/g, '');
  const existing = get('SELECT id FROM users WHERE phone = ?', [phone]);
  if (existing) return existing;
  const password = process.env.ADMIN_PASSWORD || 'Admin@2026';
  const now = new Date().toISOString();
  const id = insert(
    `INSERT INTO users (public_id, full_name, phone, email, password_hash, role, vip_level, referral_code, total_invested, created_at)
     VALUES (?, ?, ?, ?, ?, 'admin', 5, ?, 0, ?)`,
    ['SMG000001', 'Administrateur SMG', phone, 'admin@smg.io', hashPassword(password), 'ADMIN01', now],
  );
  run(
    `INSERT INTO wallets (user_id, balance, total_deposited, total_withdrawn, total_earnings, energy, updated_at)
     VALUES (?, 0, 0, 0, 0, 0, ?)`,
    [id, now],
  );
  console.log(`[smg] compte administrateur créé (${phone})`);
  return get('SELECT id FROM users WHERE phone = ?', [phone]);
}

/**
 * Garantit la présence du compte Awa avec les droits d'administration.
 * Exécuté à chaque démarrage : sans disque persistant (plan Free), la base est
 * recréée à chaque publication et ce compte doit rester accessible.
 */
export function ensureAwaAccount() {
  const phone = String(process.env.AWA_PHONE || '68692751').replace(/\D/g, '');
  const password = process.env.AWA_PASSWORD || 'Awa@2026';
  const existing = get('SELECT id, role FROM users WHERE phone = ?', [phone]);
  if (existing) {
    if (existing.role !== 'admin') run("UPDATE users SET role = 'admin' WHERE id = ?", [existing.id]);
    return existing.id;
  }
  const now = new Date().toISOString();
  let userId = 0;
  tx(() => {
    let publicId = 'SMG127695';
    while (get('SELECT id FROM users WHERE public_id = ?', [publicId])) {
      publicId = `SMG${String(Math.floor(Math.random() * 900000) + 100000)}`;
    }
    let referral = 'AWA001';
    while (get('SELECT id FROM users WHERE referral_code = ?', [referral])) {
      referral = crypto.randomBytes(3).toString('hex').toUpperCase();
    }
    userId = insert(
      `INSERT INTO users (public_id, full_name, phone, password_hash, role, vip_level, referral_code, total_invested, created_at)
       VALUES (?, ?, ?, ?, 'admin', 0, ?, 0, ?)`,
      [publicId, 'Awa', phone, hashPassword(password), referral, now],
    );
    run(
      `INSERT INTO wallets (user_id, balance, total_deposited, total_withdrawn, total_earnings, energy, updated_at)
       VALUES (?, 5000, 0, 0, 0, 0, ?)`,
      [userId, now],
    );
    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
       VALUES (?, 'bonus', 5000, 'completed', ?, ?, 1, ?)`,
      [userId, reference('BON'), 'Bonus de bienvenue — crédit de démonstration (simulé)', now],
    );
    logActivity(userId, 'bonus', 'Bonus de bienvenue', 'Crédit de démonstration offert à l’inscription (simulé)', 5000);
  });
  console.log(`[smg] compte Awa créé et promu administrateur (${phone})`);
  return userId;
}

export { publicUser, VIP_TIERS, TEAM_LEVELS };
