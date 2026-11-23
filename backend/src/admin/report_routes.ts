import { Router, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { EVENT_SELECT, hydrate_events, type EventRow } from '../events/event_queries.js';
import { not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { to_csv, type CsvValue } from '../utils/csv.js';
import { parse_id, validate_body } from '../utils/validate.js';
import { admin_event_query } from './event_schemas.js';
import { build_admin_where } from './event_routes.js';

const bool_param = z.enum(['true', 'false']).transform((value) => value === 'true');
const page_fields = {
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
};

export const admin_review_router = Router();

const review_query = z.object({
  hidden: bool_param.optional(),
  event_id: z.coerce.number().int().positive().optional(),
  ...page_fields,
});

admin_review_router.get('/', (req, res) => {
  const query = review_query.parse(req.query);
  const where: string[] = ['1 = 1'];
  const params: unknown[] = [];
  if (query.hidden !== undefined) {
    where.push('v.is_hidden = ?');
    params.push(query.hidden ? 1 : 0);
  }
  if (query.event_id !== undefined) {
    where.push('v.event_id = ?');
    params.push(query.event_id);
  }

  const total = (
    db.prepare(`SELECT COUNT(*) AS count FROM review v WHERE ${where.join(' AND ')}`).get(...(params as never[])) as {
      count: number;
    }
  ).count;

  const rows = db
    .prepare(
      `SELECT v.id, v.event_id, e.title AS event_title, v.user_id, u.name AS user_name, v.rating, v.comment,
              v.is_hidden, v.created_at
       FROM review v JOIN event e ON e.id = v.event_id JOIN "user" u ON u.id = v.user_id
       WHERE ${where.join(' AND ')}
       ORDER BY v.created_at DESC, v.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...(params as never[]), query.page_size, (query.page - 1) * query.page_size) as { is_hidden: number }[];

  res.json({
    items: rows.map((row) => ({ ...row, is_hidden: row.is_hidden === 1 })),
    total,
    page: query.page,
    page_size: query.page_size,
  });
});

admin_review_router.patch('/:id', validate_body(z.object({ is_hidden: z.boolean() })), (req, res) => {
  const id = parse_id(req.params.id);
  const { is_hidden } = req.body as { is_hidden: boolean };

  db.transaction(() => {
    const result = db.prepare('UPDATE review SET is_hidden = ? WHERE id = ?').run(is_hidden ? 1 : 0, id);
    if (result.changes === 0) throw not_found('review not found');
    write_audit_log(db, {
      actor_id: req.user!.id,
      action: is_hidden ? 'review.hide' : 'review.show',
      target_type: 'review',
      target_id: id,
    });
  })();
  res.json({ ok: true, is_hidden });
});

export const admin_dashboard_router = Router();

admin_dashboard_router.get('/', (_req, res) => {
  const now = new Date().toISOString();
  const one = <T>(sql: string, ...params: unknown[]) => db.prepare(sql).get(...(params as never[])) as T;

  const counts = one<{
    total: number;
    draft: number;
    published: number;
    cancelled: number;
    upcoming: number;
    ongoing: number;
    ended: number;
  }>(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(status = 'draft'), 0) AS draft,
            COALESCE(SUM(status = 'published'), 0) AS published,
            COALESCE(SUM(status = 'cancelled'), 0) AS cancelled,
            COALESCE(SUM(status = 'published' AND start_at > ?), 0) AS upcoming,
            COALESCE(SUM(status = 'published' AND start_at <= ? AND end_at >= ?), 0) AS ongoing,
            COALESCE(SUM(status = 'published' AND end_at < ?), 0) AS ended
     FROM event WHERE deleted_at IS NULL`,
    now,
    now,
    now,
    now,
  );

  const per_category = db
    .prepare(
      `SELECT c.id AS category_id, c.name, COUNT(e.id) AS event_count
       FROM category c LEFT JOIN event e ON e.category_id = c.id AND e.deleted_at IS NULL
       GROUP BY c.id ORDER BY event_count DESC, c.name COLLATE NOCASE`,
    )
    .all();

  const per_event = db
    .prepare(
      `SELECT e.id AS event_id, e.title, e.status, e.start_at, e.capacity,
              (SELECT COUNT(*) FROM rsvp r WHERE r.event_id = e.id AND r.status = 'going') AS going_count,
              (SELECT COUNT(*) FROM rsvp r WHERE r.event_id = e.id AND r.status = 'waitlisted') AS waitlist_count,
              (SELECT ROUND(AVG(v.rating), 1) FROM review v WHERE v.event_id = e.id AND v.is_hidden = 0) AS rating_avg,
              (SELECT COUNT(*) FROM review v WHERE v.event_id = e.id AND v.is_hidden = 0) AS rating_count
       FROM event e WHERE e.deleted_at IS NULL AND e.status <> 'draft'
       ORDER BY e.start_at DESC, e.id DESC LIMIT 200`,
    )
    .all();

  const users = one<{ total: number; admins: number }>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(role = 'admin'), 0) AS admins FROM "user"`,
  );
  const reviews = one<{ total: number; hidden: number }>(
    'SELECT COUNT(*) AS total, COALESCE(SUM(is_hidden), 0) AS hidden FROM review',
  );

  res.json({ events: counts, per_category, per_event, users, reviews });
});

export const admin_audit_router = Router();

const audit_query = z.object({
  action: z.string().trim().max(60).optional(),
  actor_id: z.coerce.number().int().positive().optional(),
  target_type: z.string().trim().max(40).optional(),
  ...page_fields,
});

admin_audit_router.get('/', (req, res) => {
  const query = audit_query.parse(req.query);
  const where: string[] = ['1 = 1'];
  const params: unknown[] = [];
  if (query.action) {
    where.push('a.action = ?');
    params.push(query.action);
  }
  if (query.actor_id !== undefined) {
    where.push('a.actor_id = ?');
    params.push(query.actor_id);
  }
  if (query.target_type) {
    where.push('a.target_type = ?');
    params.push(query.target_type);
  }

  const total = (
    db.prepare(`SELECT COUNT(*) AS count FROM audit_log a WHERE ${where.join(' AND ')}`).get(...(params as never[])) as {
      count: number;
    }
  ).count;

  const items = db
    .prepare(
      `SELECT a.id, a.actor_id, u.name AS actor_name, a.action, a.target_type, a.target_id, a.created_at
       FROM audit_log a LEFT JOIN "user" u ON u.id = a.actor_id
       WHERE ${where.join(' AND ')}
       ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...(params as never[]), query.page_size, (query.page - 1) * query.page_size);

  res.json({ items, total, page: query.page, page_size: query.page_size });
});

export const admin_export_router = Router();

const EXPORT_ROW_LIMIT = 50_000;

function send_csv(res: Response, filename: string, headers: string[], rows: CsvValue[][]): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(to_csv(headers, rows));
}

const stamp = () => new Date().toISOString().slice(0, 10);

admin_export_router.get('/events.csv', (req, res) => {
  const query = admin_event_query.parse(req.query);
  const now = new Date();
  const { where, params } = build_admin_where(query, now);

  const rows = db
    .prepare(`${EVENT_SELECT} WHERE ${where} ORDER BY e.start_at DESC, e.id DESC LIMIT ?`)
    .all(...(params as never[]), EXPORT_ROW_LIMIT) as EventRow[];
  const events = hydrate_events(rows, req.user!.id, now);

  write_audit_log(db, { actor_id: req.user!.id, action: 'export.events', target_type: 'export', target_id: null });
  send_csv(
    res,
    `events-${stamp()}.csv`,
    ['id', 'title', 'category', 'status', 'phase', 'start_at', 'end_at', 'venue_name', 'address', 'price', 'is_free', 'capacity', 'going_count', 'waitlist_count', 'rating_avg', 'rating_count', 'organizer_name', 'contact', 'website_url', 'tags'],
    events.map((event) => [
      event.id,
      event.title,
      event.category.name,
      event.status,
      event.phase,
      event.start_at,
      event.end_at,
      event.venue_name,
      event.address,
      event.price,
      event.is_free,
      event.capacity,
      event.going_count,
      event.waitlist_count,
      event.rating_avg,
      event.rating_count,
      event.organizer_name,
      event.contact,
      event.website_url,
      event.tags.join('; '),
    ]),
  );
});

admin_export_router.get('/rsvps.csv', (req, res) => {
  const { event_id } = z.object({ event_id: z.coerce.number().int().positive().optional() }).parse(req.query);
  const rows = db
    .prepare(
      `SELECT r.event_id, e.title AS event_title, r.user_id, u.name AS user_name, u.email AS user_email, r.status, r.created_at
       FROM rsvp r JOIN event e ON e.id = r.event_id JOIN "user" u ON u.id = r.user_id
       WHERE e.deleted_at IS NULL AND (? IS NULL OR r.event_id = ?)
       ORDER BY r.event_id, r.status, r.created_at, r.id LIMIT ?`,
    )
    .all(event_id ?? null, event_id ?? null, EXPORT_ROW_LIMIT) as Record<string, CsvValue>[];

  write_audit_log(db, { actor_id: req.user!.id, action: 'export.rsvps', target_type: 'export', target_id: null });
  send_csv(
    res,
    `rsvps-${stamp()}.csv`,
    ['event_id', 'event_title', 'user_id', 'user_name', 'user_email', 'status', 'created_at'],
    rows.map((row) => [row.event_id, row.event_title, row.user_id, row.user_name, row.user_email, row.status, row.created_at]),
  );
});

admin_export_router.get('/reviews.csv', (req, res) => {
  const { event_id } = z.object({ event_id: z.coerce.number().int().positive().optional() }).parse(req.query);
  const rows = db
    .prepare(
      `SELECT v.id, v.event_id, e.title AS event_title, v.user_id, u.name AS user_name, v.rating, v.comment, v.is_hidden, v.created_at
       FROM review v JOIN event e ON e.id = v.event_id JOIN "user" u ON u.id = v.user_id
       WHERE e.deleted_at IS NULL AND (? IS NULL OR v.event_id = ?)
       ORDER BY v.event_id, v.created_at, v.id LIMIT ?`,
    )
    .all(event_id ?? null, event_id ?? null, EXPORT_ROW_LIMIT) as Record<string, CsvValue>[];

  write_audit_log(db, { actor_id: req.user!.id, action: 'export.reviews', target_type: 'export', target_id: null });
  send_csv(
    res,
    `reviews-${stamp()}.csv`,
    ['id', 'event_id', 'event_title', 'user_id', 'user_name', 'rating', 'comment', 'is_hidden', 'created_at'],
    rows.map((row) => [row.id, row.event_id, row.event_title, row.user_id, row.user_name, row.rating, row.comment, row.is_hidden === 1, row.created_at]),
  );
});
