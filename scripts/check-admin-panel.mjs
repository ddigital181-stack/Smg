/**
 * Vérifie le panneau administrateur de bout en bout sur une base temporaire :
 * autorisations, comptes, soldes, machines, VIP, recharges, retraits,
 * transactions, parrainage, notifications et promotion des investisseurs.
 *
 * Exécution : node scripts/check-admin-panel.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const dbPath = process.env.DB_PATH || '/tmp/smg-admin-panel-test.sqlite';
for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${dbPath}${suffix}`, { force: true });

const port = 34567;
const base = `http://127.0.0.1:${port}`;
const failures = [];
const check = (label, condition, detail = '') => {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
    console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

const child = spawn(process.execPath, ['server/index.mjs'], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(port), DB_PATH: dbPath, NODE_ENV: 'test' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (chunk) => {
  serverLog += String(chunk);
});
child.stderr.on('data', (chunk) => {
  serverLog += String(chunk);
});

async function api(route, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  const session = cookies.map((value) => value.split(';')[0]).find((value) => value.startsWith('smg_session=')) || null;
  return { status: response.status, body: data, cookie: session };
}

async function waitForServer() {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`le serveur s'est arrêté (code ${child.exitCode})\n${serverLog}`);
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`le serveur n'a pas répondu à temps\n${serverLog}`);
}

try {
  await waitForServer();
  console.log('Panneau administrateur');

  // --- Autorisations -------------------------------------------------------
  const health = await api('/api/health');
  check('service de santé disponible', health.status === 200 && health.body?.ok === true, `statut ${health.status}`);

  const anon = await api('/api/admin/stats');
  check('admin sans session refusé (401)', anon.status === 401, `statut ${anon.status}`);

  const registered = await api('/api/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Investisseur Contrôle',
      phone: '22670111222',
      password: 'Test@2026',
      confirmPassword: 'Test@2026',
      referralCode: 'ADMIN01',
    },
  });
  check('inscription du compte investisseur', registered.status === 201 && Boolean(registered.cookie), `statut ${registered.status} ${JSON.stringify(registered.body)}`);
  let investorCookie = registered.cookie;
  const investor = registered.body?.user;
  check('compte créé avec le rôle user', investor?.role === 'user', `rôle ${investor?.role}`);

  const forbidden = await api('/api/admin/stats', { cookie: investorCookie });
  check('compte simple refusé sur le panneau (403)', forbidden.status === 403, `statut ${forbidden.status}`);

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { phone: '22670000000', password: 'Admin@2026' },
  });
  check('connexion administrateur', adminLogin.status === 200 && adminLogin.body?.user?.role === 'admin', `statut ${adminLogin.status}`);
  const adminCookie = adminLogin.cookie;
  const adminId = adminLogin.body?.user?.id;

  // --- Vue d'ensemble ------------------------------------------------------
  const stats = await api('/api/admin/stats', { cookie: adminCookie });
  const statsKeys = ['users', 'admins', 'investors', 'pendingDeposits', 'pendingWithdrawals', 'activeMachines', 'turnover'];
  check('statistiques accessibles à l’admin', stats.status === 200, `statut ${stats.status}`);
  check(
    'statistiques complètes',
    statsKeys.every((key) => typeof stats.body?.[key] === 'number'),
    JSON.stringify(Object.keys(stats.body || {})),
  );
  check('compte investisseur compté', stats.body?.users >= 2, `utilisateurs ${stats.body?.users}`);

  // --- Comptes -------------------------------------------------------------
  const search = await api('/api/admin/users?search=22670111222', { cookie: adminCookie });
  const foundUser = (search.body?.items || []).find((row) => row.publicId === investor?.publicId);
  check('recherche de compte par téléphone', Boolean(foundUser), `statut ${search.status}`);
  check('solde exposé dans la fiche', typeof foundUser?.balance === 'number', `solde ${foundUser?.balance}`);

  const balanceBefore = Number(foundUser?.balance || 0);
  const credit = await api(`/api/admin/users/${foundUser?.id}/balance`, {
    method: 'POST',
    body: { amount: 2500, note: 'Contrôle panneau' },
    cookie: adminCookie,
  });
  const afterCredit = await api('/api/auth/me', { cookie: investorCookie });
  check('crédit de solde par l’admin', credit.status === 200 && credit.body?.ok === true, `statut ${credit.status}`);
  check(
    'solde crédité côté membre',
    Number(afterCredit.body?.user?.wallet?.balance) === balanceBefore + 2500,
    `attendu ${balanceBefore + 2500}, reçu ${afterCredit.body?.user?.wallet?.balance}`,
  );

  const overDebit = await api(`/api/admin/users/${foundUser?.id}/balance`, {
    method: 'POST',
    body: { amount: -99999999 },
    cookie: adminCookie,
  });
  check('débit supérieur au solde refusé', overDebit.status === 400 && overDebit.body?.code === 'INSUFFICIENT_FUNDS', `statut ${overDebit.status} ${overDebit.body?.code}`);

  const blocked = await api(`/api/admin/users/${foundUser?.id}`, { method: 'PATCH', body: { isBlocked: true }, cookie: adminCookie });
  const blockedSession = await api('/api/auth/me', { cookie: investorCookie });
  check('blocage de compte appliqué', blocked.status === 200 && blockedSession.status === 401, `statut ${blocked.status}/${blockedSession.status}`);
  await api(`/api/admin/users/${foundUser?.id}`, { method: 'PATCH', body: { isBlocked: false }, cookie: adminCookie });
  const relogin = await api('/api/auth/login', { method: 'POST', body: { phone: '22670111222', password: 'Test@2026' } });
  check('reconnexion possible après déblocage', relogin.status === 200 && Boolean(relogin.cookie), `statut ${relogin.status}`);
  investorCookie = relogin.cookie;

  const selfDemote = await api(`/api/admin/users/${adminId}`, { method: 'PATCH', body: { role: 'user' }, cookie: adminCookie });
  check('auto-rétrogradation bloquée', selfDemote.status === 400 && selfDemote.body?.code === 'SELF_DEMOTE', `statut ${selfDemote.status} ${selfDemote.body?.code}`);

  // --- Machines & prix -----------------------------------------------------
  const catalog = await api('/api/machines', { cookie: investorCookie });
  const starter = (catalog.body?.items || catalog.body?.machines || []).find((row) => row.code === 'V0');
  check('catalogue machines accessible', Boolean(starter), `statut ${catalog.status}`);
  const purchase = await api(`/api/machines/${starter?.id}/purchase`, {
    method: 'POST',
    body: { idempotencyKey: `check-panel-${Date.now()}` },
    cookie: investorCookie,
  });
  check('achat de machine par le membre', purchase.status < 400, `statut ${purchase.status} ${JSON.stringify(purchase.body)}`);

  // --- Promotion des investisseurs ----------------------------------------
  const investors = await api('/api/admin/investors', { cookie: adminCookie });
  check(
    'investisseur listé dans le panneau',
    (investors.body?.items || []).some((row) => row.publicId === investor?.publicId),
    `statut ${investors.status}`,
  );
  const promote = await api('/api/admin/investors/promote', { method: 'POST', body: {}, cookie: adminCookie });
  check('promotion exécutée', promote.status === 200, `statut ${promote.status}`);
  check(
    'compte investisseur promu',
    (promote.body?.promoted || []).some((row) => row.publicId === investor?.publicId),
    JSON.stringify(promote.body),
  );
  const promotedAccess = await api('/api/admin/stats', { cookie: investorCookie });
  check('accès admin accordé au promu', promotedAccess.status === 200, `statut ${promotedAccess.status}`);

  const created = await api('/api/admin/machines', {
    method: 'POST',
    body: { code: 'V9', name: 'Contrôle Node', price: 9000, dailyIncome: 300, cycleDays: 30 },
    cookie: adminCookie,
  });
  check('création de machine', created.status === 201 && Number.isInteger(created.body?.id), `statut ${created.status}`);
  const duplicate = await api('/api/admin/machines', {
    method: 'POST',
    body: { code: 'V9', name: 'Doublon', price: 9000, dailyIncome: 300, cycleDays: 30 },
    cookie: adminCookie,
  });
  check('code machine unique', duplicate.status === 409 && duplicate.body?.code === 'CODE_TAKEN', `statut ${duplicate.status}`);

  const patched = await api(`/api/admin/machines/${created.body?.id}`, { method: 'PATCH', body: { price: 9500 }, cookie: adminCookie });
  const machinesList = await api('/api/admin/machines', { cookie: adminCookie });
  const newMachine = (machinesList.body?.items || []).find((row) => row.code === 'V9');
  check('prix de machine modifiable', patched.status === 200 && newMachine?.price === 9500, `prix ${newMachine?.price}`);
  check('revenu total recalculé', newMachine?.totalReturn === 9000, `total ${newMachine?.totalReturn}`);
  const deactivated = await api(`/api/admin/machines/${created.body?.id}`, { method: 'PATCH', body: { isActive: false }, cookie: adminCookie });
  const afterDeactivation = await api('/api/admin/machines', { cookie: adminCookie });
  const offMachine = (afterDeactivation.body?.items || []).find((row) => row.code === 'V9');
  check('machine désactivable', deactivated.status === 200 && offMachine?.isActive === false, `actif ${offMachine?.isActive}`);

  // --- VIP & commissions ---------------------------------------------------
  const settings = await api('/api/admin/settings', { cookie: adminCookie });
  check('paramètres VIP chargés', settings.status === 200 && Array.isArray(settings.body?.vipTiers), `statut ${settings.status}`);
  const badTiers = await api('/api/admin/settings', { method: 'PATCH', body: { vipTiers: [60000, 0] }, cookie: adminCookie });
  check('paliers VIP non croissants refusés', badTiers.status === 400, `statut ${badTiers.status}`);
  const goodTiers = await api('/api/admin/settings', { method: 'PATCH', body: { vipTiers: [0, 60000, 250000] }, cookie: adminCookie });
  check(
    'paliers VIP enregistrés',
    goodTiers.status === 200 && goodTiers.body?.vipTiers?.[1]?.min === 60000 && goodTiers.body?.vipTiers?.length === 3,
    JSON.stringify(goodTiers.body?.vipTiers),
  );
  const badRates = await api('/api/admin/settings', { method: 'PATCH', body: { teamLevels: [0.6] }, cookie: adminCookie });
  check('commission hors bornes refusée', badRates.status === 400, `statut ${badRates.status}`);
  const goodRates = await api('/api/admin/settings', { method: 'PATCH', body: { teamLevels: [0.15, 0.08, 0.05] }, cookie: adminCookie });
  check('commissions de parrainage enregistrées', goodRates.status === 200 && goodRates.body?.teamLevels?.length === 3, JSON.stringify(goodRates.body?.teamLevels));

  // --- Recharges -----------------------------------------------------------
  const deposit = await api('/api/wallet/deposit', {
    method: 'POST',
    body: { amount: 10000, method: 'orange_money', phone: '22670111222', fullName: 'Investisseur Contrôle' },
    cookie: investorCookie,
  });
  check('demande de recharge créée', deposit.status === 201 && Number.isInteger(deposit.body?.depositId), `statut ${deposit.status} ${JSON.stringify(deposit.body)}`);
  const pendingDeposits = await api('/api/admin/deposits?status=pending', { cookie: adminCookie });
  check(
    'recharge visible côté admin',
    (pendingDeposits.body?.items || []).some((row) => row.id === deposit.body?.depositId),
    `statut ${pendingDeposits.status}`,
  );
  const depositReview = await api(`/api/admin/deposits/${deposit.body?.depositId}/review`, {
    method: 'POST',
    body: { action: 'approve', note: 'Contrôle panneau' },
    cookie: adminCookie,
  });
  const approvedDeposits = await api('/api/admin/deposits?status=approved', { cookie: adminCookie });
  check('recharge validée par l’admin', depositReview.status === 200, `statut ${depositReview.status}`);
  check(
    'recharge approuvée dans l’historique',
    (approvedDeposits.body?.items || []).some((row) => row.id === deposit.body?.depositId),
    `statut ${approvedDeposits.status}`,
  );

  // --- Retraits ------------------------------------------------------------
  const payout = await api('/api/wallet/payout-account', {
    method: 'PUT',
    body: { holderName: 'Investisseur Contrôle', method: 'orange_money', walletNumber: '22670111222', phone: '22670111222' },
    cookie: investorCookie,
  });
  check('compte de versement enregistré', payout.status === 200 && Boolean(payout.body?.account), `statut ${payout.status}`);
  const withdrawal = await api('/api/wallet/withdraw', {
    method: 'POST',
    body: { amount: 2000, holderName: 'Investisseur Contrôle', method: 'orange_money', accountNumber: '22670111222', phone: '22670111222' },
    cookie: investorCookie,
  });
  check('demande de retrait créée', withdrawal.status === 201, `statut ${withdrawal.status} ${JSON.stringify(withdrawal.body)}`);
  const pendingWithdrawals = await api('/api/admin/withdrawals?status=pending', { cookie: adminCookie });
  const pendingWithdrawal = (pendingWithdrawals.body?.items || []).find((row) => row.amount === 2000);
  check('retrait visible côté admin', Boolean(pendingWithdrawal), `statut ${pendingWithdrawals.status}`);
  const withdrawalReview = await api(`/api/admin/withdrawals/${pendingWithdrawal?.id}/review`, {
    method: 'POST',
    body: { action: 'reject', note: 'Contrôle panneau' },
    cookie: adminCookie,
  });
  const rejectedWithdrawals = await api('/api/admin/withdrawals?status=rejected', { cookie: adminCookie });
  check('retrait refusé par l’admin', withdrawalReview.status === 200, `statut ${withdrawalReview.status}`);
  check(
    'retrait refusé dans l’historique',
    (rejectedWithdrawals.body?.items || []).some((row) => row.id === pendingWithdrawal?.id),
    `statut ${rejectedWithdrawals.status}`,
  );

  // --- Transactions, parrainage, notifications -----------------------------
  const adjustments = await api('/api/admin/transactions?type=adjustment', { cookie: adminCookie });
  check(
    'transactions filtrables par type',
    adjustments.status === 200 && (adjustments.body?.items || []).some((row) => row.type === 'adjustment'),
    `statut ${adjustments.status}`,
  );
  const referrals = await api('/api/admin/referrals', { cookie: adminCookie });
  check('parrainage consultable', referrals.status === 200 && Array.isArray(referrals.body?.items), `statut ${referrals.status}`);
  check('parrainage enregistré à l’inscription', (referrals.body?.items || []).length >= 1, `entrées ${(referrals.body?.items || []).length}`);

  const broadcast = await api('/api/admin/notifications', {
    method: 'POST',
    body: { title: 'Maintenance planifiée', body: 'Le service sera indisponible 10 minutes.' },
    cookie: adminCookie,
  });
  check('notification diffusée', broadcast.status === 201 && broadcast.body?.ok === true, `statut ${broadcast.status}`);
  const targeted = await api('/api/admin/notifications', {
    method: 'POST',
    body: { userId: foundUser?.id, title: 'Message personnel', body: 'Votre compte a été vérifié.' },
    cookie: adminCookie,
  });
  check('notification ciblée', targeted.status === 201 && targeted.body?.ok === true, `statut ${targeted.status}`);
  const notifications = await api('/api/admin/notifications', { cookie: adminCookie });
  const titles = (notifications.body?.items || []).map((row) => row.title);
  check('notifications listées', titles.includes('Maintenance planifiée') && titles.includes('Message personnel'), JSON.stringify(titles.slice(0, 5)));
} catch (error) {
  failures.push(`exécution interrompue — ${error.message}`);
  console.error(error);
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, 200));
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${dbPath}${suffix}`, { force: true });
}

if (failures.length) {
  console.error(`\n${failures.length} échec(s) :`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log('\nToutes les vérifications du panneau admin sont passées.');
console.log(`base de test : ${path.basename(dbPath)}`);
