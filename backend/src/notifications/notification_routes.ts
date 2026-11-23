import { Router } from 'express';
import { db } from '../db/connection.js';
import { require_auth } from '../auth/middleware.js';
import { not_found } from '../utils/app_error.js';
import { parse_id } from '../utils/validate.js';

export const notification_router = Router();

notification_router.use(require_auth);

interface NotificationRow {
  id: number;
  type: string;
  body: string;
  read: number;
  created_at: string;
  event_id: number | null;
}

notification_router.get('/', (req, res) => {
  const user_id = req.user!.id;
  const rows = db
    .prepare(
      `SELECT id, type, body, read, created_at, event_id FROM notification
       WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50`,
    )
    .all(user_id) as NotificationRow[];
  const { count } = db
    .prepare('SELECT COUNT(*) AS count FROM notification WHERE user_id = ? AND read = 0')
    .get(user_id) as { count: number };

  res.json({ items: rows.map((row) => ({ ...row, read: row.read === 1 })), unread_count: count });
});

notification_router.post('/read_all', (req, res) => {
  db.prepare('UPDATE notification SET read = 1 WHERE user_id = ? AND read = 0').run(req.user!.id);
  res.json({ ok: true });
});

notification_router.post('/:id/read', (req, res) => {
  const result = db
    .prepare('UPDATE notification SET read = 1 WHERE id = ? AND user_id = ?')
    .run(parse_id(req.params.id), req.user!.id);
  if (result.changes === 0) throw not_found('notification not found');
  res.json({ ok: true });
});
