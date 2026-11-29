import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';

const require = createRequire(import.meta.url);

export const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'smg.sqlite');
const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
const SQL = await initSqlJs({ locateFile: () => wasmPath });

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const onDisk = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
const db = new SQL.Database(onDisk ? new Uint8Array(onDisk) : undefined);
db.run('PRAGMA foreign_keys = ON;');

let flushTimer = null;

export function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const data = Buffer.from(db.export());
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, DB_PATH);
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      flush();
    } catch (error) {
      console.error('[db] persist failed', error.message);
    }
  }, 120);
}

process.on('exit', () => {
  try {
    flush();
  } catch {
    /* ignore */
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    try {
      flush();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
}

export function all(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally {
    stmt.free();
  }
}

export function get(sql, params = []) {
  const rows = all(sql, params);
  return rows.length ? rows[0] : null;
}

export function run(sql, params = []) {
  db.run(sql, params);
  scheduleFlush();
  return db.getRowsModified();
}

export function insert(sql, params = []) {
  run(sql, params);
  return Number(get('SELECT last_insert_rowid() AS id').id);
}

/** Exécute une fonction dans une transaction atomique (protection double écriture). */
export function tx(fn) {
  db.run('BEGIN');
  try {
    const result = fn();
    db.run('COMMIT');
    flush();
    return result;
  } catch (error) {
    try {
      db.run('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw error;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  vip_level INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by INTEGER,
  total_invested INTEGER NOT NULL DEFAULT 0,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallets (
  user_id INTEGER PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0,
  total_deposited INTEGER NOT NULL DEFAULT 0,
  total_withdrawn INTEGER NOT NULL DEFAULT 0,
  total_earnings INTEGER NOT NULL DEFAULT 0,
  energy INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS machines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tier INTEGER NOT NULL DEFAULT 0,
  price INTEGER NOT NULL,
  daily_income INTEGER NOT NULL,
  cycle_days INTEGER NOT NULL,
  total_return INTEGER NOT NULL,
  icon TEXT NOT NULL DEFAULT 'cpu',
  accent TEXT NOT NULL DEFAULT '#00D9F5',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_machines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  machine_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  price_paid INTEGER NOT NULL,
  daily_income INTEGER NOT NULL,
  cycle_days INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_credited_at TEXT NOT NULL,
  earned INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  simulated INTEGER NOT NULL DEFAULT 1,
  metadata TEXT,
  idempotency_key TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deposits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  method TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reference TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by INTEGER
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  holder_name TEXT NOT NULL,
  method TEXT NOT NULL,
  account_number TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reference TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by INTEGER
);

CREATE TABLE IF NOT EXISTS payout_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  holder_name TEXT NOT NULL,
  method TEXT NOT NULL,
  wallet_number TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL,
  referee_id INTEGER NOT NULL,
  level INTEGER NOT NULL,
  rate REAL NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (referrer_id, referee_id)
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  root_user_id INTEGER NOT NULL,
  member_id INTEGER NOT NULL,
  level INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (root_user_id, member_id)
);

CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  amount INTEGER NOT NULL DEFAULT 0,
  simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'info',
  read_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tx_user ON transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_act_user ON activities(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_um_user ON user_machines(user_id, status);
CREATE INDEX IF NOT EXISTS idx_team_root ON teams(root_user_id, level);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);
`;

db.exec(SCHEMA);

export const VIP_TIERS = [
  { level: 0, label: 'VIP 0', min: 0 },
  { level: 1, label: 'VIP 1', min: 50000 },
  { level: 2, label: 'VIP 2', min: 200000 },
  { level: 3, label: 'VIP 3', min: 500000 },
  { level: 4, label: 'VIP 4', min: 1500000 },
  { level: 5, label: 'VIP 5', min: 5000000 },
];

export const TEAM_LEVELS = [
  { level: 1, label: 'A', rate: 0.15 },
  { level: 2, label: 'B', rate: 0.08 },
  { level: 3, label: 'C', rate: 0.04 },
  { level: 4, label: 'D', rate: 0.02 },
];

export const INVESTOR_PROMOTION_KEY = 'investors_promoted_at';

export function getSetting(key) {
  const row = get('SELECT value FROM platform_settings WHERE key = ?', [key]);
  return row ? row.value : null;
}

export function setSetting(key, value) {
  run(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, String(value), new Date().toISOString()],
  );
}

function readJsonSetting(key) {
  const raw = getSetting(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Paliers VIP configurés par l'administrateur (repli sur les valeurs par défaut). */
export function getVipTiers() {
  const raw = readJsonSetting('vip_tiers');
  if (!Array.isArray(raw) || raw.length < 2) return VIP_TIERS;
  const mins = raw
    .map((value) => Math.max(0, Math.round(Number(value) || 0)))
    .sort((a, b) => a - b)
    .filter((value, index, list) => index === 0 || value > list[index - 1]);
  mins[0] = 0;
  return mins.map((min, level) => ({ level, label: `VIP ${level}`, min }));
}

/** Commissions de parrainage configurées par l'administrateur. */
export function getTeamLevels() {
  const raw = readJsonSetting('team_levels');
  if (!Array.isArray(raw) || raw.length < 1) return TEAM_LEVELS;
  return raw.map((rate, index) => ({
    level: index + 1,
    label: String.fromCharCode(65 + index),
    rate: Math.min(0.5, Math.max(0, Number(rate) || 0)),
  }));
}

/**
 * Nomme administrateurs les comptes ayant déjà investi (machine achetée).
 * Exécuté une fois au démarrage, puis disponible depuis le panneau admin.
 */
export function promoteInvestorAccounts({ force = false } = {}) {
  const alreadyAt = getSetting(INVESTOR_PROMOTION_KEY);
  if (alreadyAt && !force) return { promoted: [], alreadyAt };
  const rows = all(
    `SELECT u.id, u.full_name, u.public_id
       FROM users u
      WHERE u.role <> 'admin'
        AND (u.total_invested > 0 OR EXISTS (SELECT 1 FROM user_machines m WHERE m.user_id = u.id))
      ORDER BY u.total_invested DESC`,
  );
  const stamp = new Date().toISOString();
  for (const row of rows) {
    run("UPDATE users SET role = 'admin' WHERE id = ?", [row.id]);
    insert(
      'INSERT INTO activities (user_id, category, title, description, amount, simulated, created_at) VALUES (?, ?, ?, ?, 0, 1, ?)',
      [row.id, 'bonus', 'Statut administrateur accordé', 'Compte investisseur promu administrateur de la plateforme', stamp],
    );
    insert('INSERT INTO notifications (user_id, title, body, kind, created_at) VALUES (?, ?, ?, ?, ?)', [
      row.id,
      'Accès administrateur activé',
      'Votre compte investisseur dispose désormais des droits d’administration de la plateforme.',
      'info',
      stamp,
    ]);
  }
  setSetting(INVESTOR_PROMOTION_KEY, stamp);
  flush();
  return { promoted: rows, alreadyAt: null };
}

const MACHINE_SEED = [
  { code: 'V0', name: 'Starter Node', tier: 0, price: 5000, daily: 250, days: 60, icon: 'cpu', accent: '#00D9F5' },
  { code: 'V1', name: 'Quantum Edge', tier: 1, price: 15000, daily: 900, days: 60, icon: 'server', accent: '#00E5D0' },
  { code: 'V2', name: 'Nova Cluster', tier: 2, price: 50000, daily: 3500, days: 90, icon: 'layers', accent: '#087FE5' },
  { code: 'V3', name: 'Titan Array', tier: 3, price: 120000, daily: 9600, days: 90, icon: 'database', accent: '#7C5CFF' },
  { code: 'V4', name: 'Hyper Grid', tier: 4, price: 300000, daily: 27000, days: 120, icon: 'boxes', accent: '#FF9B16' },
  { code: 'V5', name: 'Orion Mainframe', tier: 5, price: 800000, daily: 80000, days: 150, icon: 'radar', accent: '#FF5C8A' },
  { code: 'V6', name: 'Singularity Core', tier: 6, price: 2000000, daily: 220000, days: 180, icon: 'orbit', accent: '#00E5D0' },
];

function seedMachines() {
  const count = Number(get('SELECT COUNT(*) AS n FROM machines').n);
  if (count > 0) return;
  const now = new Date().toISOString();
  MACHINE_SEED.forEach((machine, index) => {
    run(
      `INSERT INTO machines (code, name, tier, price, daily_income, cycle_days, total_return, icon, accent, is_active, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        machine.code,
        machine.name,
        machine.tier,
        machine.price,
        machine.daily,
        machine.days,
        machine.daily * machine.days,
        machine.icon,
        machine.accent,
        index,
        now,
      ],
    );
  });
}

function ensureColumn(table, column, definition) {
  const columns = all(`PRAGMA table_info(${table})`);
  if (!columns.some((entry) => entry.name === column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/** Colonnes et tables nécessaires à l'automatisation des paiements. */
function migratePayments() {
  for (const table of ['deposits', 'withdrawals']) {
    ensureColumn(table, 'provider', 'TEXT');
    ensureColumn(table, 'provider_ref', 'TEXT');
    ensureColumn(table, 'provider_status', 'TEXT');
    ensureColumn(table, 'payment_url', 'TEXT');
    ensureColumn(table, 'provider_error', 'TEXT');
    ensureColumn(table, 'synced_at', 'TEXT');
  }
  db.run(`CREATE TABLE IF NOT EXISTS payment_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL UNIQUE,
    reference TEXT,
    kind TEXT,
    status TEXT,
    payload TEXT,
    created_at TEXT NOT NULL
  );`);
  db.run('CREATE INDEX IF NOT EXISTS idx_payment_events_reference ON payment_events(reference)');
}

migratePayments();

/** Colonne additive : pays choisi par l'utilisateur à l'inscription. */
function migrateUsers() {
  ensureColumn('users', 'country', "TEXT NOT NULL DEFAULT 'BF'");
}

migrateUsers();
seedMachines();
try {
  const promotion = promoteInvestorAccounts();
  if (promotion.promoted.length) {
    console.log(`[smg] ${promotion.promoted.length} compte(s) investisseur(s) promu(s) administrateur`);
  }
} catch (error) {
  console.error('[smg] promotion des investisseurs échouée', error.message);
}
flush();

export default db;
