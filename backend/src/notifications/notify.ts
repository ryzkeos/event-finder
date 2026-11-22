import type { Db } from '../db/connection.js';

export const NOTIFICATION_TYPES = {
  waitlist_promoted: 'waitlist_promoted',
  event_cancelled: 'event_cancelled',
  event_changed: 'event_changed',
  event_starting_soon: 'event_starting_soon',
  leave_now: 'leave_now',
} as const;

export interface NewNotification {
  user_id: number;
  type: string;
  body: string;
  event_id: number | null;
}

export function create_notification(database: Db, notification: NewNotification): void {
  database
    .prepare('INSERT INTO notification (user_id, type, body, event_id) VALUES (?, ?, ?, ?)')
    .run(notification.user_id, notification.type, notification.body, notification.event_id);
}

export function notify_event_audience(
  database: Db,
  event_id: number,
  type: string,
  body: string,
  exclude_user_id: number | null = null,
): number {
  const users = database
    .prepare(
      `SELECT user_id FROM rsvp WHERE event_id = ?
       UNION
       SELECT user_id FROM favorite WHERE event_id = ?`,
    )
    .all(event_id, event_id) as { user_id: number }[];

  let sent = 0;
  for (const { user_id } of users) {
    if (user_id === exclude_user_id) continue;
    create_notification(database, { user_id, type, body, event_id });
    sent++;
  }
  return sent;
}
