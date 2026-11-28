import { all, get, insert, run, tx } from './db.mjs';
import { ApiError, accrueEarnings, logActivity, notify, reference } from './engine.mjs';

const BONUS_TITLE = 'Bonus chance quotidien';
const MIN = 100;
const MAX = 500;

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function bonusStatus(userId) {
  const last = get('SELECT created_at FROM activities WHERE user_id = ? AND title = ? ORDER BY created_at DESC LIMIT 1', [
    userId,
    BONUS_TITLE,
  ]);
  const history = all(
    "SELECT id, title, description, amount, created_at FROM activities WHERE user_id = ? AND category = 'bonus' ORDER BY created_at DESC LIMIT 40",
    [userId],
  ).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    amount: row.amount,
    createdAt: row.created_at,
  }));
  return {
    claimedToday: Boolean(last && String(last.created_at).slice(0, 10) === today()),
    lastClaimAt: last ? last.created_at : null,
    min: MIN,
    max: MAX,
    simulated: true,
    history,
  };
}

export function claimDailyBonus(userId) {
  accrueEarnings(userId);
  return tx(() => {
    const day = today();
    const existing = get('SELECT id FROM activities WHERE user_id = ? AND title = ? AND substr(created_at, 1, 10) = ?', [
      userId,
      BONUS_TITLE,
      day,
    ]);
    if (existing) throw new ApiError(429, 'Bonus déjà réclamé aujourd’hui. Revenez demain.', 'BONUS_CLAIMED');

    const amount = MIN + Math.floor(Math.random() * ((MAX - MIN) / 50 + 1)) * 50;
    const stamp = new Date().toISOString();
    run('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?', [amount, stamp, userId]);
    insert(
      `INSERT INTO transactions (user_id, type, amount, status, reference, description, simulated, created_at)
       VALUES (?, 'bonus', ?, 'completed', ?, ?, 1, ?)`,
      [userId, amount, reference('BON'), 'Bonus chance quotidien (gain aléatoire simulé)', stamp],
    );
    logActivity(userId, 'bonus', BONUS_TITLE, 'Gain aléatoire simulé du jour', amount);
    notify(userId, 'Bonus chance réclamé', `Vous avez gagné ${amount} FCFA sur votre portefeuille de démonstration.`, 'success');
    return { amount, claimedAt: stamp };
  });
}
