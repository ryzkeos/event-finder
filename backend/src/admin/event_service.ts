import { db } from '../db/connection.js';
import { compute_phase, type EventStatus } from '../events/phase.js';
import { promote_waitlist } from '../events/rsvp_service.js';
import { get_node, nearest_node } from '../graph/index.js';
import { NOTIFICATION_TYPES, notify_event_audience } from '../notifications/notify.js';
import { bad_request, conflict, not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import type { EventCreate, EventPatch } from './event_schemas.js';

interface EventRecord {
  id: number;
  title: string;
  category_id: number;
  node_id: number;
  venue_name: string;
  address: string;
  lat: number;
  lng: number;
  start_at: string;
  end_at: string;
  price: number;
  capacity: number | null;
  status: EventStatus;
  deleted_at: string | null;
}

const RECORD_COLUMNS =
  'id, title, category_id, node_id, venue_name, address, lat, lng, start_at, end_at, price, capacity, status, deleted_at';

function load_record(event_id: number): EventRecord {
  const row = db.prepare(`SELECT ${RECORD_COLUMNS} FROM event WHERE id = ?`).get(event_id) as EventRecord | undefined;
  if (!row || row.deleted_at !== null) throw not_found('event not found');
  return row;
}

function require_category(category_id: number): void {
  if (!db.prepare('SELECT 1 FROM category WHERE id = ?').get(category_id)) {
    throw bad_request('invalid_category', 'category does not exist');
  }
}

function resolve_node_id(lat: number, lng: number, node_id: number | undefined): number {
  if (node_id !== undefined) {
    if (!get_node(node_id)) throw bad_request('invalid_node', 'node does not exist');
    return node_id;
  }
  const nearest = nearest_node(lat, lng);
  if (!nearest) throw conflict('graph_empty', 'the road network has no nodes yet');
  return nearest.node.id;
}

function replace_tags(event_id: number, tags: string[]): void {
  db.prepare('DELETE FROM event_tag WHERE event_id = ?').run(event_id);
  const insert = db.prepare('INSERT OR IGNORE INTO event_tag (event_id, tag) VALUES (?, ?)');
  for (const tag of tags) insert.run(event_id, tag);
}

export function create_event(actor_id: number, input: EventCreate): number {
  return db.transaction(() => {
    require_category(input.category_id);
    const node_id = resolve_node_id(input.lat, input.lng, input.node_id);

    const result = db
      .prepare(
        `INSERT INTO event (title, description, category_id, node_id, venue_name, address, lat, lng, start_at, end_at,
                            price, is_free, capacity, image_url, organizer_name, contact, website_url, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.title,
        input.description,
        input.category_id,
        node_id,
        input.venue_name,
        input.address,
        input.lat,
        input.lng,
        input.start_at,
        input.end_at,
        input.price,
        input.price === 0 ? 1 : 0,
        input.capacity,
        input.image_url,
        input.organizer_name,
        input.contact,
        input.website_url,
        input.status,
        actor_id,
      );
    const event_id = Number(result.lastInsertRowid);
    replace_tags(event_id, input.tags);
    write_audit_log(db, { actor_id, action: 'event.create', target_type: 'event', target_id: event_id });
    return event_id;
  })();
}

export function update_event(actor_id: number, event_id: number, patch: EventPatch): number {
  return db.transaction(() => {
    const current = load_record(event_id);
    const next = {
      ...current,
      ...Object.fromEntries(Object.entries(patch).filter(([key]) => key !== 'tags' && key !== 'is_free' && key !== 'node_id')),
    } as EventRecord & Record<string, unknown>;

    if (next.end_at <= next.start_at) throw bad_request('invalid_dates', 'end_at must be after start_at');
    if (patch.category_id !== undefined) require_category(patch.category_id);

    const moved = patch.lat !== undefined || patch.lng !== undefined;
    if (patch.node_id !== undefined || moved) {
      next.node_id = resolve_node_id(next.lat, next.lng, patch.node_id);
    }

    const price = patch.is_free === true && patch.price === undefined ? 0 : next.price;
    next.price = price;

    db.prepare(
      `UPDATE event SET title = ?, description = COALESCE(?, description), category_id = ?, node_id = ?, venue_name = ?,
              address = ?, lat = ?, lng = ?, start_at = ?, end_at = ?, price = ?, is_free = ?, capacity = ?,
              image_url = CASE WHEN ? THEN ? ELSE image_url END, organizer_name = COALESCE(?, organizer_name),
              contact = COALESCE(?, contact), website_url = CASE WHEN ? THEN ? ELSE website_url END
       WHERE id = ?`,
    ).run(
      next.title,
      patch.description ?? null,
      next.category_id,
      next.node_id,
      next.venue_name,
      next.address,
      next.lat,
      next.lng,
      next.start_at,
      next.end_at,
      price,
      price === 0 ? 1 : 0,
      next.capacity,
      'image_url' in patch ? 1 : 0,
      patch.image_url ?? null,
      patch.organizer_name ?? null,
      patch.contact ?? null,
      'website_url' in patch ? 1 : 0,
      patch.website_url ?? null,
      event_id,
    );

    if (patch.tags) replace_tags(event_id, patch.tags);
    if (patch.capacity !== undefined) promote_waitlist(db, event_id);

    if (current.status === 'published' && compute_phase(current.start_at, current.end_at) !== 'ended') {
      const changed: string[] = [];
      if (next.start_at !== current.start_at || next.end_at !== current.end_at) changed.push('time');
      if (next.node_id !== current.node_id || next.venue_name !== current.venue_name || next.address !== current.address) {
        changed.push('place');
      }
      if (next.title !== current.title) changed.push('title');
      if (price !== current.price) changed.push('price');
      if (changed.length > 0) {
        notify_event_audience(
          db,
          event_id,
          NOTIFICATION_TYPES.event_changed,
          `"${next.title}" was updated (${changed.join(', ')}). Please check the details.`,
        );
      }
    }

    write_audit_log(db, { actor_id, action: 'event.update', target_type: 'event', target_id: event_id });
    return event_id;
  })();
}

export function publish_event(actor_id: number, event_id: number): void {
  db.transaction(() => {
    const current = load_record(event_id);
    if (current.status !== 'draft') throw conflict('invalid_status', 'only draft events can be published');
    db.prepare(`UPDATE event SET status = 'published' WHERE id = ?`).run(event_id);
    write_audit_log(db, { actor_id, action: 'event.publish', target_type: 'event', target_id: event_id });
  })();
}

export function cancel_event(actor_id: number, event_id: number): void {
  db.transaction(() => {
    const current = load_record(event_id);
    if (current.status !== 'published') throw conflict('invalid_status', 'only published events can be cancelled');
    db.prepare(`UPDATE event SET status = 'cancelled' WHERE id = ?`).run(event_id);
    notify_event_audience(db, event_id, NOTIFICATION_TYPES.event_cancelled, `"${current.title}" was cancelled by the organizer.`);
    write_audit_log(db, { actor_id, action: 'event.cancel', target_type: 'event', target_id: event_id });
  })();
}

export function delete_event(actor_id: number, event_id: number): void {
  db.transaction(() => {
    const current = load_record(event_id);
    if (current.status === 'published' && compute_phase(current.start_at, current.end_at) !== 'ended') {
      notify_event_audience(db, event_id, NOTIFICATION_TYPES.event_cancelled, `"${current.title}" is no longer available.`);
    }
    db.prepare('UPDATE event SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), event_id);
    write_audit_log(db, { actor_id, action: 'event.delete', target_type: 'event', target_id: event_id });
  })();
}
