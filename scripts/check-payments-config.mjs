/**
 * Vérifie la configuration AlphaPay du panneau administrateur de bout en bout
 * sur une base temporaire : autorisations, masquage des secrets, validation,
 * statut public, test de connexion et désactivation.
 *
 * Exécution : node scripts/check-payments-config.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const dbPath = process.env.DB_PATH || '/tmp/smg-payments-config-test.sqlite';
for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${dbPath}${suffix}`, { force: true });

const port = 34571;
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
  const raw = await response.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  const session = cookies.map((value) => value.split(';')[0]).find((value) => value.startsWith('smg_session=')) || null;
  return { status: response.status, body: data, raw, cookie: session };
}

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Le serveur n'a pas démarré.\n${serverLog}`);
}

const TEST_KEY = 'sk_test_1234567890abcdef';
const TEST_SECRET = 'whsec_test_secret_42';

try {
  await waitForServer();

  console.log('Autorisations');
  const anonymous = await api('/api/admin/payments/config');
  check('config refusée sans session', anonymous.status === 401, `status ${anonymous.status}`);

  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { phone: '22670000000', password: 'Admin@2026' },
  });
  check('connexion administrateur', login.status === 200 && Boolean(login.cookie), `status ${login.status}`);
  const adminCookie = login.cookie;

  const memberPhone = '70112233';
  const registered = await api('/api/auth/register', {
    method: 'POST',
    body: { fullName: 'Membre Test', phone: memberPhone, password: 'Membre@2026', confirmPassword: 'Membre@2026' },
  });
  check('création d’un membre simple', registered.status === 201, `status ${registered.status}`);
  const memberCookie = registered.cookie;
  const memberAttempt = await api('/api/admin/payments/config', { cookie: memberCookie });
  check('config refusée à un membre simple', memberAttempt.status === 403, `status ${memberAttempt.status}`);

  console.log('État initial');
  const initial = await api('/api/admin/payments/config', { cookie: adminCookie });
  check('lecture de la configuration', initial.status === 200, `status ${initial.status}`);
  check('aucune clé configurée au départ', initial.body?.automated === false && initial.body?.apiKey?.configured === false);
  check('mode simulé signalé', initial.body?.mode === 'simulated', String(initial.body?.mode));
  check(
    'URL de webhook exposée à l’administrateur',
    typeof initial.body?.webhookUrl === 'string' && initial.body.webhookUrl.endsWith('/api/payments/webhook'),
    String(initial.body?.webhookUrl),
  );

  console.log('Validation');
  const badKey = await api('/api/admin/payments/config', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { apiKey: 'pas-une-cle' },
  });
  check('clé invalide refusée', badKey.status === 400, `status ${badKey.status}`);
  check('message de validation explicite', /sk_test_|sk_live_/.test(String(badKey.body?.error || '')));

  const badUrl = await api('/api/admin/payments/config', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { baseUrl: 'http://insecure.example' },
  });
  check('URL non https refusée', badUrl.status === 400, `status ${badUrl.status}`);

  console.log('Enregistrement');
  const saved = await api('/api/admin/payments/config', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { apiKey: TEST_KEY, webhookSecret: TEST_SECRET, country: 'BF', currency: 'XOF' },
  });
  check('configuration enregistrée', saved.status === 200, `status ${saved.status}`);
  check('clé déclarée configurée', saved.body?.apiKey?.configured === true);
  check('mode sandbox déduit du préfixe', saved.body?.mode === 'sandbox', String(saved.body?.mode));
  check(
    'clé masquée dans la réponse',
    typeof saved.body?.apiKey?.hint === 'string' &&
      saved.body.apiKey.hint.startsWith('sk_test_') &&
      saved.body.apiKey.hint.includes('••••'),
    String(saved.body?.apiKey?.hint),
  );
  check('secret masqué dans la réponse', saved.body?.webhookSecret?.configured === true);
  check('clé brute jamais renvoyée', !saved.raw.includes(TEST_KEY) && !saved.raw.includes('1234567890abcdef'));
  check('secret brut jamais renvoyé', !saved.raw.includes(TEST_SECRET));
  check('source indiquée', saved.body?.apiKey?.source === 'database', String(saved.body?.apiKey?.source));

  const persisted = await api('/api/admin/payments/config', { cookie: adminCookie });
  check('configuration relue depuis la base', persisted.body?.apiKey?.configured === true && persisted.body?.mode === 'sandbox');

  console.log('Statut public');
  const status = await api('/api/payments/status');
  check('statut public accessible', status.status === 200, `status ${status.status}`);
  check('automatisation active côté membre', status.body?.automated === true);
  check('aucun secret dans le statut public', !status.raw.includes(TEST_KEY) && !status.raw.includes(TEST_SECRET));
  check(
    'moyens mobile money automatisables',
    Array.isArray(status.body?.automatedMethods) && status.body.automatedMethods.includes('orange_money'),
  );

  console.log('Test de connexion');
  const tested = await api('/api/admin/payments/test', { method: 'POST', cookie: adminCookie, body: {} });
  check(
    'test de connexion refusé proprement avec une clé factice',
    tested.status === 502 || tested.status === 503,
    `status ${tested.status}`,
  );
  check('message d’erreur exploitable', typeof tested.body?.error === 'string' && tested.body.error.length > 5);
  const stillAlive = await api('/api/payments/status');
  check('serveur toujours disponible après l’échec du test', stillAlive.status === 200);

  console.log('Désactivation');
  const cleared = await api('/api/admin/payments/config/clear', { method: 'POST', cookie: adminCookie, body: {} });
  check('désactivation acceptée', cleared.status === 200, `status ${cleared.status}`);
  check('clé effacée', cleared.body?.apiKey?.configured === false && cleared.body?.automated === false);
  const statusAfter = await api('/api/payments/status');
  check('retour au mode manuel côté membre', statusAfter.body?.automated === false);

  console.log('Persistance');
  const reread = await api('/api/admin/payments/config', { cookie: adminCookie });
  check('désactivation persistée en base', reread.body?.apiKey?.configured === false);
} catch (error) {
  failures.push(String(error?.message || error));
  console.log(`  FAIL exception — ${error?.message || error}`);
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, 400));
}

if (failures.length > 0) {
  console.log(`\n${failures.length} échec(s) :`);
  for (const failure of failures) console.log(` - ${failure}`);
  console.log('\n--- journal serveur ---');
  console.log(serverLog.slice(-2000));
  process.exit(1);
}

console.log('\nToutes les vérifications de la configuration AlphaPay sont passées.');
