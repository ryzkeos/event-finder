import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { multi_stop_order, TRAVEL_MODES, type MultiStopEvent } from '../graph/index.js';
import { EVENT_SELECT, hydrate_events, type EventRow } from '../events/event_queries.js';
import { origin_fields, require_origin, resolve_origin } from '../events/origin.js';
import { compute_phase } from '../events/phase.js';
import { require_auth } from '../auth/middleware.js';
import { bad_request, not_found } from '../utils/app_error.js';
import { validate_body } from '../utils/validate.js';

export const me_router = Router();

me_router.use(require_auth);

const MAX_TRIP_EVENTS = 10;

const trip_schema = z.object({
  event_ids: z.array(z.number().int().positive()).min(1).max(MAX_TRIP_EVENTS),
  mode: z.enum(TRAVEL_MODES).default('walk'),
  depart_at: z.coerce.date().optional(),
  ...origin_fields,
});

const by_start = (a: EventRow, b: EventRow) => a.start_at.localeCompare(b.start_at) || a.id - b.id;

me_router.get('/favorites', (req, res) => {
  const user_id = req.user!.id;
  const rows = db
    .prepare(
      `${EVENT_SELECT}
       WHERE e.deleted_at IS NULL AND e.status IN ('published', 'cancelled')
         AND EXISTS (SELECT 1 FROM favorite f WHERE f.event_id = e.id AND f.user_id = ?)`,
    )
    .all(user_id) as EventRow[];
  res.json({ items: hydrate_events(rows.sort(by_start), user_id) });
});

me_router.get('/rsvps', (req, res) => {
  const user_id = req.user!.id;
  const rows = db
    .prepare(
      `${EVENT_SELECT}
       WHERE e.deleted_at IS NULL AND e.status IN ('published', 'cancelled')
         AND EXISTS (SELECT 1 FROM rsvp r WHERE r.event_id = e.id AND r.user_id = ?)`,
    )
    .all(user_id) as EventRow[];
  const items = hydrate_events(rows.sort(by_start), user_id).filter(
    (event) => event.phase === 'upcoming' || event.phase === 'ongoing',
  );
  res.json({ items });
});

me_router.get('/history', (req, res) => {
  const user_id = req.user!.id;
  const rows = db
    .prepare(
      `${EVENT_SELECT}
       WHERE e.deleted_at IS NULL AND e.status IN ('published', 'cancelled')
         AND (EXISTS (SELECT 1 FROM rsvp r WHERE r.event_id = e.id AND r.user_id = ?)
              OR EXISTS (SELECT 1 FROM review v WHERE v.event_id = e.id AND v.user_id = ?))`,
    )
    .all(user_id, user_id) as EventRow[];

  const reviews = new Map(
    (
      db.prepare('SELECT event_id, id, rating, comment, is_hidden FROM review WHERE user_id = ?').all(user_id) as {
        event_id: number;
        id: number;
        rating: number;
        comment: string;
        is_hidden: number;
      }[]
    ).map((review) => [review.event_id, review]),
  );

  const items = hydrate_events(rows.sort((a, b) => by_start(b, a)), user_id)
    .filter((event) => event.phase === 'ended' || event.phase === 'cancelled')
    .map((event) => {
      const mine = reviews.get(event.id);
      return {
        ...event,
        my_review: mine ? { id: mine.id, rating: mine.rating, comment: mine.comment, is_hidden: mine.is_hidden === 1 } : null,
        can_review: event.status === 'published' && event.my_rsvp?.status === 'going' && !mine,
      };
    });

  res.json({ items });
});

me_router.post('/trip', validate_body(trip_schema), (req, res) => {
  const user_id = req.user!.id;
  const body = req.body as z.infer<typeof trip_schema>;
  const event_ids = [...new Set(body.event_ids)];
  const now = new Date();

  const origin = resolve_origin(user_id, require_origin(body));

  const load = db.prepare(
    `${EVENT_SELECT}
     WHERE e.id = ? AND e.deleted_at IS NULL AND e.status = 'published'
       AND (EXISTS (SELECT 1 FROM favorite f WHERE f.event_id = e.id AND f.user_id = ?)
            OR EXISTS (SELECT 1 FROM rsvp r WHERE r.event_id = e.id AND r.user_id = ?))`,
  );

  const rows: EventRow[] = [];
  for (const event_id of event_ids) {
    const row = load.get(event_id, user_id, user_id) as EventRow | undefined;
    if (!row) throw not_found(`event ${event_id} is not in your favorites or rsvps`);
    if (compute_phase(row.start_at, row.end_at, now) === 'ended') {
      throw bad_request('event_ended', `event ${event_id} has ended`);
    }
    rows.push(row);
  }

  const stops: MultiStopEvent[] = rows.map((row) => ({
    event_id: row.id,
    node_id: row.node_id,
    start_at: new Date(row.start_at),
    end_at: new Date(row.end_at),
  }));

  const result = multi_stop_order(origin.node_id, stops, { mode: body.mode, depart_at: body.depart_at ?? now });

  res.json({
    origin,
    result,
    events: rows.map((row) => ({
      id: row.id,
      title: row.title,
      venue_name: row.venue_name,
      lat: row.lat,
      lng: row.lng,
      node_id: row.node_id,
      start_at: row.start_at,
      end_at: row.end_at,
    })),
  });
});
