import { db } from '../db/connection.js';
import { display_phase, type DisplayPhase, type EventStatus } from './phase.js';

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category_id: number;
  category_name: string;
  category_icon: string;
  node_id: number;
  venue_name: string;
  address: string;
  lat: number;
  lng: number;
  start_at: string;
  end_at: string;
  price: number;
  is_free: number;
  capacity: number | null;
  image_url: string | null;
  organizer_name: string;
  contact: string;
  website_url: string | null;
  status: EventStatus;
  going_count: number;
  waitlist_count: number;
  rating_avg: number | null;
  rating_count: number;
}

export const EVENT_SELECT = `
  SELECT e.id, e.title, e.description, e.category_id, c.name AS category_name, c.icon AS category_icon,
         e.node_id, e.venue_name, e.address, e.lat, e.lng, e.start_at, e.end_at, e.price, e.is_free,
         e.capacity, e.image_url, e.organizer_name, e.contact, e.website_url, e.status,
         (SELECT COUNT(*) FROM rsvp r WHERE r.event_id = e.id AND r.status = 'going') AS going_count,
         (SELECT COUNT(*) FROM rsvp r WHERE r.event_id = e.id AND r.status = 'waitlisted') AS waitlist_count,
         (SELECT AVG(v.rating) FROM review v WHERE v.event_id = e.id AND v.is_hidden = 0) AS rating_avg,
         (SELECT COUNT(*) FROM review v WHERE v.event_id = e.id AND v.is_hidden = 0) AS rating_count
  FROM event e JOIN category c ON c.id = e.category_id`;

export interface MyRsvp {
  status: 'going' | 'waitlisted';
  waitlist_position: number | null;
  created_at: string;
}

export interface EventView {
  id: number;
  title: string;
  description: string;
  category: { id: number; name: string; icon: string };
  node_id: number;
  venue_name: string;
  address: string;
  lat: number;
  lng: number;
  start_at: string;
  end_at: string;
  price: number;
  is_free: boolean;
  capacity: number | null;
  going_count: number;
  waitlist_count: number;
  spots_left: number | null;
  is_full: boolean;
  image_url: string | null;
  organizer_name: string;
  contact: string;
  website_url: string | null;
  status: EventStatus;
  phase: DisplayPhase;
  tags: string[];
  rating_avg: number | null;
  rating_count: number;
  is_favorite: boolean;
  my_rsvp: MyRsvp | null;
}

const placeholders = (count: number) => new Array(count).fill('?').join(', ');

export function hydrate_events(rows: EventRow[], user_id: number, now: Date = new Date()): EventView[] {
  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);
  const marks = placeholders(ids.length);

  const tags = new Map<number, string[]>();
  const tag_rows = db
    .prepare(`SELECT event_id, tag FROM event_tag WHERE event_id IN (${marks}) ORDER BY tag`)
    .all(...ids) as { event_id: number; tag: string }[];
  for (const { event_id, tag } of tag_rows) {
    const list = tags.get(event_id);
    if (list) list.push(tag);
    else tags.set(event_id, [tag]);
  }

  const favorites = new Set(
    (
      db
        .prepare(`SELECT event_id FROM favorite WHERE user_id = ? AND event_id IN (${marks})`)
        .all(user_id, ...ids) as { event_id: number }[]
    ).map((row) => row.event_id),
  );

  const rsvps = new Map<number, { id: number; status: 'going' | 'waitlisted'; created_at: string }>();
  const rsvp_rows = db
    .prepare(`SELECT id, event_id, status, created_at FROM rsvp WHERE user_id = ? AND event_id IN (${marks})`)
    .all(user_id, ...ids) as { id: number; event_id: number; status: 'going' | 'waitlisted'; created_at: string }[];
  for (const row of rsvp_rows) rsvps.set(row.event_id, row);

  const position_query = db.prepare(
    `SELECT COUNT(*) AS ahead FROM rsvp
     WHERE event_id = ? AND status = 'waitlisted' AND (created_at < ? OR (created_at = ? AND id < ?))`,
  );

  return rows.map((row) => {
    const mine = rsvps.get(row.id);
    let my_rsvp: MyRsvp | null = null;
    if (mine) {
      const waitlist_position =
        mine.status === 'waitlisted'
          ? ((position_query.get(row.id, mine.created_at, mine.created_at, mine.id) as { ahead: number }).ahead + 1)
          : null;
      my_rsvp = { status: mine.status, waitlist_position, created_at: mine.created_at };
    }

    const spots_left = row.capacity === null ? null : Math.max(0, row.capacity - row.going_count);

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: { id: row.category_id, name: row.category_name, icon: row.category_icon },
      node_id: row.node_id,
      venue_name: row.venue_name,
      address: row.address,
      lat: row.lat,
      lng: row.lng,
      start_at: row.start_at,
      end_at: row.end_at,
      price: row.price,
      is_free: row.is_free === 1,
      capacity: row.capacity,
      going_count: row.going_count,
      waitlist_count: row.waitlist_count,
      spots_left,
      is_full: spots_left === 0,
      image_url: row.image_url,
      organizer_name: row.organizer_name,
      contact: row.contact,
      website_url: row.website_url,
      status: row.status,
      phase: display_phase(row.status, row.start_at, row.end_at, now),
      tags: tags.get(row.id) ?? [],
      rating_avg: row.rating_avg === null ? null : Math.round(row.rating_avg * 10) / 10,
      rating_count: row.rating_count,
      is_favorite: favorites.has(row.id),
      my_rsvp,
    };
  });
}

export function load_visible_event(event_id: number, user_id: number): EventRow | null {
  const row = db
    .prepare(
      `${EVENT_SELECT}
       WHERE e.id = ? AND e.deleted_at IS NULL
         AND (e.status = 'published'
              OR (e.status = 'cancelled' AND (
                    EXISTS (SELECT 1 FROM rsvp WHERE event_id = e.id AND user_id = ?)
                 OR EXISTS (SELECT 1 FROM favorite WHERE event_id = e.id AND user_id = ?)
                 OR EXISTS (SELECT 1 FROM review WHERE event_id = e.id AND user_id = ?))))`,
    )
    .get(event_id, user_id, user_id, user_id) as EventRow | undefined;
  return row ?? null;
}
