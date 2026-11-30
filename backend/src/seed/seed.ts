import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/connection.js';
import { apply_schema } from '../db/schema.js';
import { init_graph, verify_graph } from '../graph/index.js';
import {
  CATEGORIES,
  SAMPLE_EVENTS,
  SAMPLE_FAVORITES,
  SAMPLE_RSVPS,
  SAMPLE_REVIEWS,
  SAMPLE_USERS,
  TRAFFIC_RULES,
  type When,
} from './sample_data.js';
import { assign_venues, insert_region, load_osm_regions, OSM_DIR } from './osm_graph.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const seed_env = z.object({
  SEED_ADMIN_NAME: z.string().trim().min(1).default('admin'),
  SEED_ADMIN_EMAIL: z.email().default('admin@event-finder.local'),
  SEED_ADMIN_PASSWORD: z.string().min(8).max(72),
  SEED_USER_PASSWORD: z.string().min(8).max(72),
});

const parsed_env = seed_env.safeParse(process.env);
if (!parsed_env.success) {
  const lines = parsed_env.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  console.error(`set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD (8 to 72 characters) in .env\n${lines.join('\n')}`);
  process.exit(1);
}
const seed_config = parsed_env.data;

function local_midnight_utc(timezone: string): number {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  const utc_guess = Date.parse(`${ymd}T00:00:00Z`);
  const offset_text =
    new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
      .formatToParts(new Date(utc_guess))
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(offset_text);
  const offset_min = match ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
  return utc_guess - offset_min * 60_000;
}

const today_start = local_midnight_utc(config.timezone);
const now = Date.now();

function resolve_when(when: When): { start: number; end: number } {
  if ('day' in when) {
    const start = today_start + when.day * DAY_MS + when.hour * HOUR_MS;
    return { start, end: start + when.duration_h * HOUR_MS };
  }
  const start = Math.round((now + when.from_now_h * HOUR_MS) / 60_000) * 60_000;
  return { start, end: start + when.duration_h * HOUR_MS };
}

const iso = (ms: number) => new Date(ms).toISOString();

const force_reset = process.argv.includes('--reset');

apply_schema(db);

const existing = db.prepare('SELECT (SELECT COUNT(*) FROM node) + (SELECT COUNT(*) FROM "user") AS total').get() as {
  total: number;
};
if (existing.total > 0 && !force_reset) {
  console.error('database already has data. run "npm run seed:reset" to wipe it and seed again.');
  process.exit(1);
}

const RESET_ORDER = [
  'audit_log',
  'notification',
  'review',
  'favorite',
  'rsvp',
  'saved_place',
  'event_tag',
  'event',
  'category',
  'password_reset',
  'session',
  'edge',
  'node',
  'traffic_rule',
  '"user"',
];

const insert_id = (result: { lastInsertRowid: number | bigint }) => Number(result.lastInsertRowid);

const osm_regions = load_osm_regions();
if (osm_regions.length === 0) {
  console.error(`no osm json files found in ${OSM_DIR}. export your area with the overpass queries in backend/osm/README.md, save the files there, then run the seed again.`);
  process.exit(1);
}
const assigned = assign_venues(osm_regions, SAMPLE_EVENTS.map((event) => ({ key: event.key, kinds: event.venue_kinds, match: event.venue_match })));
if (!assigned) {
  console.error('the osm files have no named places (schools, parks, halls, courts). use the overpass queries in backend/osm/README.md so the sample events have venues.');
  process.exit(1);
}

const run_seed = db.transaction(() => {
  if (force_reset) {
    for (const table of RESET_ORDER) db.exec(`DELETE FROM ${table}`);
    db.exec('DELETE FROM sqlite_sequence');
  }

  const insert_user = db.prepare('INSERT INTO "user" (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
  const admin_id = insert_id(
    insert_user.run(
      seed_config.SEED_ADMIN_NAME,
      seed_config.SEED_ADMIN_EMAIL.toLowerCase(),
      bcrypt.hashSync(seed_config.SEED_ADMIN_PASSWORD, config.bcrypt_rounds),
      'admin',
    ),
  );

  const sample_password_hash = bcrypt.hashSync(seed_config.SEED_USER_PASSWORD, config.bcrypt_rounds);
  const user_ids = new Map<string, number>();
  for (const user of SAMPLE_USERS) {
    user_ids.set(user.key, insert_id(insert_user.run(user.name, user.email, sample_password_hash, 'user')));
  }

  const category_ids = new Map<string, number>();
  const insert_category = db.prepare('INSERT INTO category (name, icon) VALUES (?, ?)');
  for (const category of CATEGORIES) {
    category_ids.set(category.name, insert_id(insert_category.run(category.name, category.icon)));
  }

  interface VenueNode {
    id: number;
    name: string;
    lat: number;
    lng: number;
    region: string;
  }
  const venue_nodes = new Map<string, VenueNode>();

  const names = new Map<string, Map<string, string>>();
  for (const assignment of assigned.values()) {
    const labels = names.get(assignment.region.region) ?? new Map<string, string>();
    if (!labels.has(assignment.node_key)) labels.set(assignment.node_key, assignment.name);
    names.set(assignment.region.region, labels);
  }
  const node_ids = new Map<string, number>();
  for (const region of osm_regions) {
    const labels = names.get(region.region) ?? new Map<string, string>();
    const ids = insert_region(db, region, (key) => (labels.has(key) ? 'venue' : 'junction'), (key) => labels.get(key));
    for (const [key, id] of ids) node_ids.set(`${region.region}:${key}`, id);
  }
  for (const [event_key, assignment] of assigned) {
    const node = assignment.region.graph.nodes.find((item) => item.key === assignment.node_key)!;
    const label = names.get(assignment.region.region)!.get(assignment.node_key)!;
    venue_nodes.set(event_key, { id: node_ids.get(`${assignment.region.region}:${assignment.node_key}`)!, name: label, lat: node.lat, lng: node.lng, region: assignment.region.region });
  }

  const insert_rule = db.prepare(
    'INSERT INTO traffic_rule (day_type, start_hour, end_hour, multiplier) VALUES (?, ?, ?, ?)',
  );
  for (const rule of TRAFFIC_RULES) insert_rule.run(rule.day_type, rule.start_hour, rule.end_hour, rule.multiplier);

  const insert_event = db.prepare(
    `INSERT INTO event (title, description, category_id, node_id, venue_name, address, lat, lng, start_at, end_at,
                        price, is_free, capacity, image_url, organizer_name, contact, website_url, status,
                        created_by, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, NULL)`,
  );
  const insert_tag = db.prepare('INSERT INTO event_tag (event_id, tag) VALUES (?, ?)');

  const event_ids = new Map<string, number>();
  const event_times = new Map<string, { start: number; end: number }>();
  for (const event of SAMPLE_EVENTS) {
    const node = venue_nodes.get(event.key)!;
    const { start, end } = resolve_when(event.when);
    const event_id = insert_id(
      insert_event.run(
        event.title,
        event.description,
        category_ids.get(event.category),
        node.id,
        node.name,
        `${node.name}, ${node.region}`,
        node.lat,
        node.lng,
        iso(start),
        iso(end),
        event.price,
        event.price === 0 ? 1 : 0,
        event.capacity,
        event.organizer_name,
        event.contact,
        event.website_url,
        event.status,
        admin_id,
      ),
    );
    event_ids.set(event.key, event_id);
    event_times.set(event.key, { start, end });
    for (const tag of event.tags) insert_tag.run(event_id, tag);
  }

  const insert_rsvp = db.prepare('INSERT INTO rsvp (event_id, user_id, status, created_at) VALUES (?, ?, ?, ?)');
  SAMPLE_RSVPS.forEach((rsvp, index) => {
    const created = event_times.get(rsvp.event)!.start - 7 * DAY_MS + index * 60_000;
    insert_rsvp.run(event_ids.get(rsvp.event), user_ids.get(rsvp.user), rsvp.status, iso(created));
  });

  const insert_review = db.prepare(
    'INSERT INTO review (event_id, user_id, rating, comment, is_hidden, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  SAMPLE_REVIEWS.forEach((review, index) => {
    const created = event_times.get(review.event)!.end + 2 * HOUR_MS + index * 60_000;
    insert_review.run(
      event_ids.get(review.event),
      user_ids.get(review.user),
      review.rating,
      review.comment,
      review.is_hidden ? 1 : 0,
      iso(created),
    );
  });

  const insert_favorite = db.prepare('INSERT INTO favorite (user_id, event_id) VALUES (?, ?)');
  for (const favorite of SAMPLE_FAVORITES) {
    insert_favorite.run(user_ids.get(favorite.user), event_ids.get(favorite.event));
  }
});

run_seed();

init_graph(db);
const report = verify_graph();

console.log(`seeded ${SAMPLE_USERS.length + 1} users, ${SAMPLE_EVENTS.length} events`);
console.log(
  `graph: ${report.stats.node_count} nodes, ${report.stats.edge_count} edges, ` +
    `${report.stats.one_way_edge_count} one way, ${report.stats.blocked_edge_count} blocked`,
);
console.log(`graph check: ${report.ok ? 'ok' : 'problems found'}`);
console.log(`admin login: ${seed_config.SEED_ADMIN_EMAIL}`);
db.close();
