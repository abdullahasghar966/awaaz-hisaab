import { nowIso } from '../utils/time.js';

// Half-understood instructions waiting for one missing detail (amount, name, rate...). One per user.
export function createClarificationService(db, { clock, ttlMinutes = 10 }) {
  const q = {
    upsert: db.prepare(
      `INSERT INTO pending_clarifications (business_id, user_id, intent_json, missing_json, attempts, source_message_id,
         created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET business_id = excluded.business_id, intent_json = excluded.intent_json,
         missing_json = excluded.missing_json, attempts = excluded.attempts, source_message_id = excluded.source_message_id,
         created_at = excluded.created_at, expires_at = excluded.expires_at`,
    ),
    get: db.prepare(
      'SELECT intent_json, missing_json, attempts, source_message_id FROM pending_clarifications WHERE user_id = ? AND expires_at > ?',
    ),
    del: db.prepare('DELETE FROM pending_clarifications WHERE user_id = ?'),
  };

  function save({ businessId, userId, sourceMessageId = null }, intentResult, missing, attempts = 1) {
    const now = clock.now();
    const expires = new Date(now.getTime() + ttlMinutes * 60 * 1000);
    q.upsert.run(businessId, userId, JSON.stringify(intentResult), JSON.stringify(missing), attempts, sourceMessageId,
      nowIso(now), nowIso(expires));
  }

  function getActive(userId) {
    const r = q.get.get(userId, nowIso(clock.now()));
    if (!r) {
      q.del.run(userId);
      return null;
    }
    return {
      intentResult: JSON.parse(r.intent_json),
      missing: JSON.parse(r.missing_json),
      attempts: Number(r.attempts),
      sourceMessageId: r.source_message_id === null ? null : Number(r.source_message_id),
    };
  }

  return { save, getActive, clear: (userId) => q.del.run(userId) };
}
