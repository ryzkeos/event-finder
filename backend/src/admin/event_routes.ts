import { Router } from 'express';
import { db } from '../db/connection.js';
import { EVENT_SELECT, hydrate_events, type EventRow } from '../events/event_queries.js';
import { phase_sql, type EventPhase } from '../events/phase.js';
import { AppError, not_found } from '../utils/app_error.js';
import { add_local_days, local_midnight_utc } from '../utils/time.js';
import { parse_id, validate_body } from '../utils/validate.js';
import {
  admin_event_query,
  bulk_schema,
  event_create_schema,
  event_patch_schema,
  type AdminEventQuery,
} from './event_schemas.js';
import { cancel_event, create_event, delete_event, publish_event, update_event } from './event_service.js';

export const admin_event_router = Router();

const marks = (count: number) => new Array(count).fill('?').join(', ');
const escape_like = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

const SORT_SQL: Record<AdminEventQuery['sort'], string> = {
  start_at: 'e.start_at',
  title: 'e.title COLLATE NOCASE',
  status: 'e.status',
  price: 'e.price',
  going_count: 'going_count',
  rating_avg: 'rating_avg',
};

export function build_admin_where(query: AdminEventQuery, now: Date): { where: string; params: unknown[] } {
  const where: string[] = ['e.deleted_at IS NULL'];
  const params: unknown[] = [];

  if (query.status && query.status.length > 0) {
    where.push(`e.status IN (${marks(query.status.length)})`);
    params.push(...query.status);
  }

  if (query.phase && query.phase.length > 0) {
    const phase = phase_sql(query.phase as EventPhase[], now);
    where.push(`(e.status <> 'cancelled' AND ${phase.sql})`);
    params.push(...phase.params);
  }

  if (query.category_ids && query.category_ids.length > 0) {
    where.push(`e.category_id IN (${marks(query.category_ids.length)})`);
    params.push(...query.category_ids);
  }

  if (query.from) {
    where.push('e.start_at >= ?');
    params.push(local_midnight_utc(query.from).toISOString());
  }
  if (query.to) {
    where.push('e.start_at < ?');
    params.push(local_midnight_utc(add_local_days(query.to, 1)).toISOString());
  }

  if (query.q) {
    const pattern = `%${escape_like(query.q)}%`;
    where.push(
      `(e.title LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\' OR e.venue_name LIKE ? ESCAPE '\\'
        OR e.organizer_name LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  return { where: where.join(' AND '), params };
}

admin_event_router.get('/', (req, res) => {
  const query = admin_event_query.parse(req.query);
  const now = new Date();
  const { where, params } = build_admin_where(query, now);

  const total = (
    db.prepare(`SELECT COUNT(*) AS count FROM event e WHERE ${where}`).get(...(params as never[])) as { count: number }
  ).count;

  const direction = query.dir === 'asc' ? 'ASC' : 'DESC';
  const rows = db
    .prepare(
      `${EVENT_SELECT} WHERE ${where}
       ORDER BY ${SORT_SQL[query.sort]} ${direction}, e.id ${direction}
       LIMIT ? OFFSET ?`,
    )
    .all(...(params as never[]), query.page_size, (query.page - 1) * query.page_size) as EventRow[];

  res.json({
    items: hydrate_events(rows, req.user!.id, now),
    total,
    page: query.page,
    page_size: query.page_size,
  });
});

function load_admin_view(event_id: number, admin_id: number) {
  const row = db.prepare(`${EVENT_SELECT} WHERE e.id = ? AND e.deleted_at IS NULL`).get(event_id) as EventRow | undefined;
  if (!row) throw not_found('event not found');
  return hydrate_events([row], admin_id)[0];
}

admin_event_router.get('/:id', (req, res) => {
  const event_id = parse_id(req.params.id);
  const event = load_admin_view(event_id, req.user!.id);

  const rsvps = db
    .prepare(
      `SELECT r.id, r.user_id, u.name AS user_name, u.email AS user_email, r.status, r.created_at
       FROM rsvp r JOIN "user" u ON u.id = r.user_id
       WHERE r.event_id = ? ORDER BY r.status, r.created_at, r.id`,
    )
    .all(event_id);
  const reviews = db
    .prepare(
      `SELECT v.id, v.user_id, u.name AS user_name, v.rating, v.comment, v.is_hidden, v.created_at
       FROM review v JOIN "user" u ON u.id = v.user_id
       WHERE v.event_id = ? ORDER BY v.created_at DESC, v.id DESC`,
    )
    .all(event_id) as { is_hidden: number }[];

  res.json({
    event,
    rsvps,
    reviews: reviews.map((review) => ({ ...review, is_hidden: review.is_hidden === 1 })),
  });
});

admin_event_router.post('/', validate_body(event_create_schema), (req, res) => {
  const event_id = create_event(req.user!.id, req.body);
  res.status(201).json({ event: load_admin_view(event_id, req.user!.id) });
});

admin_event_router.post('/bulk', validate_body(bulk_schema), (req, res) => {
  const { action, ids } = req.body as { action: 'publish' | 'cancel' | 'delete'; ids: number[] };
  const actor_id = req.user!.id;
  const run = { publish: publish_event, cancel: cancel_event, delete: delete_event }[action];

  const results = [...new Set(ids)].map((id) => {
    try {
      run(actor_id, id);
      return { id, ok: true as const };
    } catch (error) {
      if (error instanceof AppError) return { id, ok: false as const, error: { code: error.code, message: error.message } };
      throw error;
    }
  });

  res.json({
    action,
    results,
    succeeded: results.filter((result) => result.ok).length,
    failed: results.filter((result) => !result.ok).length,
  });
});

admin_event_router.patch('/:id', validate_body(event_patch_schema), (req, res) => {
  const event_id = update_event(req.user!.id, parse_id(req.params.id), req.body);
  res.json({ event: load_admin_view(event_id, req.user!.id) });
});

admin_event_router.post('/:id/publish', (req, res) => {
  const event_id = parse_id(req.params.id);
  publish_event(req.user!.id, event_id);
  res.json({ event: load_admin_view(event_id, req.user!.id) });
});

admin_event_router.post('/:id/cancel', (req, res) => {
  const event_id = parse_id(req.params.id);
  cancel_event(req.user!.id, event_id);
  res.json({ event: load_admin_view(event_id, req.user!.id) });
});

admin_event_router.delete('/:id', (req, res) => {
  delete_event(req.user!.id, parse_id(req.params.id));
  res.json({ ok: true });
});
