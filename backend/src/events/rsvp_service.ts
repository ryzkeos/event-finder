import type { Db } from '../db/connection.js';
import { NOTIFICATION_TYPES, create_notification } from '../notifications/notify.js';
import { conflict, not_found } from '../utils/app_error.js';
import { compute_phase, type EventStatus } from './phase.js';

interface EventLockRow {
  id: number;
  title: string;
  capacity: number | null;
  status: EventStatus;
  start_at: string;
  end_at: string;
  deleted_at: string | null;
}

const count_going = (database: Db, event_id: number): number =>
  (
    database.prepare(`SELECT COUNT(*) AS count FROM rsvp WHERE event_id = ? AND status = 'going'`).get(event_id) as {
      count: number;
    }
  ).count;

const load_event = (database: Db, event_id: number): EventLockRow | undefined =>
  database
    .prepare('SELECT id, title, capacity, status, start_at, end_at, deleted_at FROM event WHERE id = ?')
    .get(event_id) as EventLockRow | undefined;

export function promote_waitlist(database: Db, event_id: number): number[] {
  const event = load_event(database, event_id);
  if (!event) return [];

  const open_spots = event.capacity === null ? Number.MAX_SAFE_INTEGER : event.capacity - count_going(database, event_id);
  if (open_spots <= 0) return [];

  const next_in_line = database
    .prepare(
      `SELECT id, user_id FROM rsvp
       WHERE event_id = ? AND status = 'waitlisted'
       ORDER BY created_at, id
       LIMIT ?`,
    )
    .all(event_id, Math.min(open_spots, 1_000_000)) as { id: number; user_id: number }[];

  const promote = database.prepare(`UPDATE rsvp SET status = 'going' WHERE id = ?`);
  for (const row of next_in_line) {
    promote.run(row.id);
    create_notification(database, {
      user_id: row.user_id,
      type: NOTIFICATION_TYPES.waitlist_promoted,
      body: `A spot opened up. You are now going to "${event.title}".`,
      event_id,
    });
  }
  return next_in_line.map((row) => row.user_id);
}

export interface JoinResult {
  status: 'going' | 'waitlisted';
  created: boolean;
}

export function join_event(database: Db, event_id: number, user_id: number): JoinResult {
  const run = database.transaction((): JoinResult => {
    const event = load_event(database, event_id);
    if (!event || event.deleted_at !== null || event.status !== 'published') throw not_found('event not found');
    if (compute_phase(event.start_at, event.end_at) === 'ended') throw conflict('event_ended', 'this event has ended');

    const existing = database
      .prepare('SELECT status FROM rsvp WHERE event_id = ? AND user_id = ?')
      .get(event_id, user_id) as { status: 'going' | 'waitlisted' } | undefined;
    if (existing) return { status: existing.status, created: false };

    promote_waitlist(database, event_id);

    const status = event.capacity === null || count_going(database, event_id) < event.capacity ? 'going' : 'waitlisted';
    database.prepare('INSERT INTO rsvp (event_id, user_id, status) VALUES (?, ?, ?)').run(event_id, user_id, status);
    return { status, created: true };
  });
  return run.immediate();
}

export function cancel_rsvp(database: Db, event_id: number, user_id: number): { promoted_user_ids: number[] } {
  const run = database.transaction(() => {
    const event = load_event(database, event_id);
    if (!event || event.deleted_at !== null) throw not_found('event not found');
    if (event.status === 'cancelled') throw conflict('event_cancelled', 'this event was cancelled');
    if (compute_phase(event.start_at, event.end_at) === 'ended') throw conflict('event_ended', 'this event has ended');

    const rsvp = database
      .prepare('SELECT id, status FROM rsvp WHERE event_id = ? AND user_id = ?')
      .get(event_id, user_id) as { id: number; status: 'going' | 'waitlisted' } | undefined;
    if (!rsvp) throw not_found('you have no rsvp for this event');

    database.prepare('DELETE FROM rsvp WHERE id = ?').run(rsvp.id);
    const promoted_user_ids = rsvp.status === 'going' ? promote_waitlist(database, event_id) : [];
    return { promoted_user_ids };
  });
  return run.immediate();
}
