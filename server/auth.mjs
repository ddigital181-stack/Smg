import crypto from 'node:crypto';
import { all, get, insert, run } from './db.mjs';

const SESSION_COOKIE = 'smg_session';
const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

export function isSecureRequest(req) {
  return Boolean(req.secure) || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

export function createSession(res, req, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400000);
  insert('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
    sha256(token),
    userId,
    now.toISOString(),
    expires.toISOString(),
  ]);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: SESSION_DAYS * 86400000,
  });
  return token;
}

export function destroySession(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function userFromRequest(req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const session = get('SELECT * FROM sessions WHERE token_hash = ?', [sha256(token)]);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE id = ?', [session.id]);
    return null;
  }
  const user = get('SELECT * FROM users WHERE id = ?', [session.user_id]);
  if (!user || user.is_blocked) return null;
  return user;
}

export function requireAuth(req, res, next) {
  const user = userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Session expirée ou inexistante. Veuillez vous reconnecter.', code: 'UNAUTHENTICATED' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  const user = userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Authentification requise.', code: 'UNAUTHENTICATED' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Accès réservé aux administrateurs.', code: 'FORBIDDEN' });
    return;
  }
  req.user = user;
  next();
}

export function publicUser(user) {
  if (!user) return null;
  const wallet = get('SELECT * FROM wallets WHERE user_id = ?', [user.id]);
  const teamCount = Number(get('SELECT COUNT(*) AS n FROM teams WHERE root_user_id = ?', [user.id]).n);
  return {
    id: user.id,
    publicId: user.public_id,
    fullName: user.full_name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    vipLevel: user.vip_level,
    referralCode: user.referral_code,
    country: user.country || 'BF',
    totalInvested: user.total_invested,
    teamSize: teamCount,
    createdAt: user.created_at,
    wallet: wallet
      ? {
          balance: wallet.balance,
          totalDeposited: wallet.total_deposited,
          totalWithdrawn: wallet.total_withdrawn,
          totalEarnings: wallet.total_earnings,
          energy: wallet.energy,
        }
      : { balance: 0, totalDeposited: 0, totalWithdrawn: 0, totalEarnings: 0, energy: 0 },
  };
}

export function adminUsersCount() {
  return Number(get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").n);
}

export function allSessionsFor(userId) {
  return all('SELECT id FROM sessions WHERE user_id = ?', [userId]);
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
