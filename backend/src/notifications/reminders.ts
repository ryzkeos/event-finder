import { config } from '../config.js';
import type { Db } from '../db/connection.js';
import { plan_leave } from '../events/leave_time.js';
import { dijkstra } from '../graph/index.js';
import { format_local_time, MINUTE_MS } from '../utils/time.js';
import { NOTIFICATION_TYPES, create_notification } from './notify.js';

const SOON_WINDOW_MS = 60 * MINUTE_MS;

interface GoingRow {
  user_id: number;
  event_id: number;
  title: string;
  node_id: number;
  start_at: string;
}

const already_sent = (database: Db, user_id: number, event_id: number, type: string): boolean =>
  database
    .prepare('SELECT 1 FROM notification WHERE user_id = ? AND event_id = ? AND type = ? LIMIT 1')
    .get(user_id, event_id, type) !== undefined;

function reminder_origin_node(database: Db, user_id: number): number | null {
  const row = database
    .prepare(
      `SELECT node_id FROM saved_place
       WHERE user_id = ? AND node_id IS NOT NULL
       ORDER BY CASE label WHEN 'home' THEN 0 ELSE 1 END, id
       LIMIT 1`,
    )
    .get(user_id) as { node_id: number } | undefined;
  return row?.node_id ?? null;
}

export function run_reminders(database: Db, now: Date = new Date()): { starting_soon: number; leave_now: number } {
  const horizon = new Date(now.getTime() + 24 * 60 * MINUTE_MS).toISOString();
  const rows = database
    .prepare(
      `SELECT r.user_id, e.id AS event_id, e.title, e.node_id, e.start_at
       FROM rsvp r JOIN event e ON e.id = r.event_id
       WHERE r.status = 'going' AND e.status = 'published' AND e.deleted_at IS NULL
         AND e.start_at > ? AND e.start_at <= ?`,
    )
    .all(now.toISOString(), horizon) as GoingRow[];

  let starting_soon = 0;
  let leave_now = 0;

  for (const row of rows) {
    const start_at = new Date(row.start_at);
    const until_start_ms = start_at.getTime() - now.getTime();

    if (until_start_ms <= SOON_WINDOW_MS && !already_sent(database, row.user_id, row.event_id, NOTIFICATION_TYPES.event_starting_soon)) {
      create_notification(database, {
        user_id: row.user_id,
        type: NOTIFICATION_TYPES.event_starting_soon,
        body: `"${row.title}" starts at ${format_local_time(start_at)}.`,
        event_id: row.event_id,
      });
      starting_soon++;
    }

    if (already_sent(database, row.user_id, row.event_id, NOTIFICATION_TYPES.leave_now)) continue;

    const origin_node_id = reminder_origin_node(database, row.user_id);
    if (origin_node_id === null) continue;

    const plan = plan_leave(origin_node_id, row.node_id, config.reminder_mode, start_at, now);
    if (!plan || plan.leave_at.getTime() > now.getTime()) continue;

    const route = dijkstra(origin_node_id, row.node_id, { mode: config.reminder_mode, depart_at: now });
    const minutes = route ? Math.max(1, Math.round(route.total_time_s / 60)) : Math.max(1, Math.round(plan.route_time_s / 60));
    create_notification(database, {
      user_id: row.user_id,
      type: NOTIFICATION_TYPES.leave_now,
      body: `Time to leave for "${row.title}". The trip takes about ${minutes} min (${config.reminder_mode}) from your saved place.`,
      event_id: row.event_id,
    });
    leave_now++;
  }

  return { starting_soon, leave_now };
}
