/**
 * Vérifie la promotion automatique des comptes investisseurs en administrateurs.
 * Exécution : DB_PATH=/tmp/smg-promo-test.sqlite node scripts/check-investor-promotion.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const dbPath = process.env.DB_PATH || '/tmp/smg-promo-test.sqlite';
if (!process.env.DB_PATH) process.env.DB_PATH = dbPath;
for (const suffix of ['', '-wal', '-shm']) {
  fs.rmSync(`${dbPath}${suffix}`, { force: true });
}

const db = await import('../server/db.mjs');
const { all, get, insert, promoteInvestorAccounts, INVESTOR_PROMOTION_KEY, getSetting } = db;
const { ensureAdminUser, vipInfo } = await import('../server/engine.mjs');
ensureAdminUser();

const now = new Date().toISOString();
const failures = [];
const check = (label, condition, detail = '') => {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
    console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

function createUser({ publicId, name, phone, invested = 0 }) {
  insert(
    `INSERT INTO users (public_id, full_name, phone, password_hash, role, vip_level, referral_code, total_invested, is_blocked, created_at)
     VALUES (?, ?, ?, 'scrypt$x$y', 'user', 0, ?, ?, 0, ?)`,
    [publicId, name, phone, `CODE${publicId}`, invested, now],
  );
  return Number(get('SELECT id FROM users WHERE public_id = ?', [publicId]).id);
}

function createMachine(userId, machineId, price) {
  insert(
    `INSERT INTO user_machines (user_id, machine_id, code, name, price_paid, daily_income, cycle_days,
       started_at, expires_at, last_credited_at, earned, status, created_at)
     VALUES (?, ?, 'V0', 'Starter Node', ?, 250, 60, ?, ?, ?, 0, 'active', ?)`,
    [userId, machineId, price, now, now, now, now],
  );
}

const machineId = Number(get('SELECT id FROM machines ORDER BY price ASC LIMIT 1').id);

// Compte investisseur : machine achetée, total_invested renseigné.
const investorId = createUser({ publicId: 'SMGTEST01', name: 'Investisseur Test', phone: '22670000111', invested: 5000 });
createMachine(investorId, machineId, 5000);

// Compte investisseur détecté uniquement via user_machines.
const machineOnlyId = createUser({ publicId: 'SMGTEST02', name: 'Machine Seule', phone: '22670000222' });
createMachine(machineOnlyId, machineId, 5000);

// Compte sans investissement : doit rester simple utilisateur.
const simpleId = createUser({ publicId: 'SMGTEST03', name: 'Simple Membre', phone: '22670000333' });

console.log('Promotion des investisseurs');

// La promotion tourne aussi au chargement du module, avant la création des
// comptes de test : on force une passe pour ces comptes.
const first = promoteInvestorAccounts({ force: true });
check('deux comptes investisseurs promus', first.promoted.length === 2, `reçu ${first.promoted.length}`);

const roles = Object.fromEntries(all('SELECT public_id, role FROM users').map((row) => [row.public_id, row.role]));
check('investisseur (total_invested) devient admin', roles.SMGTEST01 === 'admin', `rôle ${roles.SMGTEST01}`);
check('investisseur (machine achetée) devient admin', roles.SMGTEST02 === 'admin', `rôle ${roles.SMGTEST02}`);
check('membre sans investissement reste user', roles.SMGTEST03 === 'user', `rôle ${roles.SMGTEST03}`);
check('compte admin historique conservé', roles.SMG000001 === 'admin', `rôle ${roles.SMG000001}`);

const notif = Number(get('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND title = ?', [investorId, 'Accès administrateur activé']).n);
check('notification envoyée au promu', notif === 1, `reçu ${notif}`);

const activity = Number(get('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND category = ?', [investorId, 'bonus']).n);
check('activité tracée', activity >= 1, `reçu ${activity}`);

check('date de promotion enregistrée', Boolean(getSetting(INVESTOR_PROMOTION_KEY)));

const second = promoteInvestorAccounts();
check('relance au démarrage sans effet de bord', second.promoted.length === 0, `reçu ${second.promoted.length}`);

const forced = promoteInvestorAccounts({ force: true });
check('relance forcée ne repromeut pas un admin', forced.promoted.length === 0, `reçu ${forced.promoted.length}`);

const vip = vipInfo(5000);
check('palier VIP calculé depuis la base', typeof vip.label === 'string' && Number.isInteger(vip.level), JSON.stringify(vip));

if (failures.length) {
  console.error(`\n${failures.length} échec(s) :`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log('\nToutes les vérifications de promotion sont passées.');
console.log(`base de test : ${path.basename(dbPath)}`);
