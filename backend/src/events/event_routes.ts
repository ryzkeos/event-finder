import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/connection.js';
import { k_shortest_paths, TRAVEL_MODES } from '../graph/index.js';
import { require_auth } from '../auth/middleware.js';
import { bad_request, conflict, not_found } from '../utils/app_error.js';
import { parse_id, validate_body } from '../utils/validate.js';
import { clean_text } from '../utils/schemas.js';
import { event_list_query } from './event_filters.js';
import { hydrate_events, load_visible_event } from './event_queries.js';
import { list_event_pins, list_events } from './event_list.js';
import { plan_leave } from './leave_time.js';
import { origin_fields, require_origin, resolve_origin } from './origin.js';
import { compute_phase } from './phase.js';
import { cancel_rsvp, join_event } from './rsvp_service.js';

export const event_router = Router();

event_router.use(require_auth);

const route_query = z.object({
  mode: z.enum(TRAVEL_MODES).default('walk'),
  depart_at: z.coerce.date().optional(),
  ...origin_fields,
});

const review_schema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: clean_text(0, 1000).default(''),
});

interface ReviewRow {
  id: number;
  user_id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

const is_unique_violation = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
  (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_PRIMARYKEY';

function require_event(event_id: number, user_id: number) {
  const row = load_visible_event(event_id, user_id);
  if (!row) throw not_found('event not found');
  return row;
}

event_router.get('/', (req, res) => {
  const query = event_list_query.parse(req.query);
  res.json(list_events(query, req.user!.id));
});

event_router.get('/map', (req, res) => {
  const query = event_list_query.parse(req.query);
  res.json(list_event_pins(query, req.user!.id));
});

event_router.get('/:id', (req, res) => {
  const user_id = req.user!.id;
  const row = require_event(parse_id(req.params.id), user_id);
  const [event] = hydrate_events([row], user_id);

  const reviews = db
    .prepare(
      `SELECT v.id, v.user_id, u.name AS user_name, v.rating, v.comment, v.created_at
       FROM review v JOIN "user" u ON u.id = v.user_id
       WHERE v.event_id = ? AND v.is_hidden = 0
       ORDER BY v.created_at DESC, v.id DESC`,
    )
    .all(row.id) as ReviewRow[];

  const my_review = db
    .prepare('SELECT id, rating, comment, is_hidden, created_at FROM review WHERE event_id = ? AND user_id = ?')
    .get(row.id, user_id) as { id: number; rating: number; comment: string; is_hidden: number; created_at: string } | undefined;

  const can_review =
    event.status === 'published' &&
    event.phase === 'ended' &&
    event.my_rsvp?.status === 'going' &&
    my_review === undefined;

  res.json({
    event,
    reviews: reviews.map(({ user_id: author_id, ...rest }) => ({ ...rest, is_mine: author_id === user_id })),
    my_review: my_review ? { ...my_review, is_hidden: my_review.is_hidden === 1 } : null,
    can_review,
  });
});

event_router.get('/:id/routes', (req, res) => {
  const user_id = req.user!.id;
  const row = require_event(parse_id(req.params.id), user_id);
  const query = route_query.parse(req.query);
  const now = new Date();

  if (row.status === 'cancelled') throw conflict('event_cancelled', 'this event was cancelled');
  if (compute_phase(row.start_at, row.end_at, now) === 'ended') throw conflict('event_ended', 'this event has ended');

  const origin = resolve_origin(user_id, require_origin(query));
  const start_at = new Date(row.start_at);

  const plan = plan_leave(origin.node_id, row.node_id, query.mode, start_at, now);
  const depart_at = query.depart_at ?? plan?.depart_at ?? now;

  const routes = k_shortest_paths(origin.node_id, row.node_id, { mode: query.mode, depart_at });
  const buffer_ms = config.leave_buffer_s * 1000;

  if (routes.length === 0) {
    res.json({
      event_id: row.id,
      mode: query.mode,
      origin,
      depart_at: depart_at.toISOString(),
      no_route: true,
      message: 'No route found. The roads may be closed or this place is not connected to your start.',
      routes: [],
      leave_by: null,
    });
    return;
  }

  res.json({
    event_id: row.id,
    mode: query.mode,
    origin,
    depart_at: depart_at.toISOString(),
    no_route: false,
    message: null,
    routes: routes.map((route) => {
      const leave_ms = start_at.getTime() - route.total_time_s * 1000 - buffer_ms;
      return {
        ...route,
        leave_at: new Date(leave_ms).toISOString(),
        is_late: leave_ms < now.getTime(),
      };
    }),
    leave_by: plan
      ? {
          leave_at: plan.leave_at.toISOString(),
          route_time_s: plan.route_time_s,
          buffer_s: plan.buffer_s,
          is_late: plan.leave_at.getTime() < now.getTime(),
        }
      : null,
  });
});

event_router.post('/:id/rsvp', (req, res) => {
  const user_id = req.user!.id;
  const event_id = parse_id(req.params.id);
  require_event(event_id, user_id);

  const result = join_event(db, event_id, user_id);
  const [event] = hydrate_events([require_event(event_id, user_id)], user_id);
  res.status(result.created ? 201 : 200).json({ status: result.status, created: result.created, event });
});

event_router.delete('/:id/rsvp', (req, res) => {
  const user_id = req.user!.id;
  const event_id = parse_id(req.params.id);
  require_event(event_id, user_id);

  const { promoted_user_ids } = cancel_rsvp(db, event_id, user_id);
  const [event] = hydrate_events([require_event(event_id, user_id)], user_id);
  res.json({ ok: true, promoted_count: promoted_user_ids.length, event });
});

event_router.put('/:id/favorite', (req, res) => {
  const user_id = req.user!.id;
  const event_id = parse_id(req.params.id);
  require_event(event_id, user_id);

  db.prepare('INSERT OR IGNORE INTO favorite (user_id, event_id) VALUES (?, ?)').run(user_id, event_id);
  res.json({ ok: true, is_favorite: true });
});

event_router.delete('/:id/favorite', (req, res) => {
  const user_id = req.user!.id;
  const event_id = parse_id(req.params.id);
  require_event(event_id, user_id);

  db.prepare('DELETE FROM favorite WHERE user_id = ? AND event_id = ?').run(user_id, event_id);
  res.json({ ok: true, is_favorite: false });
});

event_router.post('/:id/reviews', validate_body(review_schema), (req, res) => {
  const user_id = req.user!.id;
  const row = require_event(parse_id(req.params.id), user_id);
  const { rating, comment } = req.body as { rating: number; comment: string };

  if (row.status !== 'published') throw conflict('event_not_reviewable', 'this event cannot be reviewed');
  if (compute_phase(row.start_at, row.end_at) !== 'ended') {
    throw conflict('event_not_ended', 'you can review an event after it ends');
  }

  const rsvp = db
    .prepare('SELECT status FROM rsvp WHERE event_id = ? AND user_id = ?')
    .get(row.id, user_id) as { status: 'going' | 'waitlisted' } | undefined;
  if (rsvp?.status !== 'going') throw bad_request('rsvp_required', 'only people who were going can review this event');

  try {
    const result = db
      .prepare('INSERT INTO review (event_id, user_id, rating, comment) VALUES (?, ?, ?, ?)')
      .run(row.id, user_id, rating, comment);
    res.status(201).json({ review: { id: Number(result.lastInsertRowid), rating, comment } });
  } catch (error) {
    if (is_unique_violation(error)) throw conflict('already_reviewed', 'you already reviewed this event');
    throw error;
  }
});
