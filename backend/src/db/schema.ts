import type { Db } from './connection.js';

const NOW_UTC = `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "user" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user'))
);

CREATE TABLE IF NOT EXISTS session (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(user_id);
CREATE INDEX IF NOT EXISTS idx_session_expires ON session(expires_at);

CREATE TABLE IF NOT EXISTS node (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('junction', 'place', 'venue')),
  region TEXT
);

CREATE TABLE IF NOT EXISTS edge (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_node_id INTEGER NOT NULL REFERENCES node(id) ON DELETE CASCADE,
  to_node_id INTEGER NOT NULL REFERENCES node(id) ON DELETE CASCADE,
  distance_m REAL,
  walk_time_s REAL,
  bike_time_s REAL,
  drive_time_s REAL,
  is_one_way INTEGER NOT NULL DEFAULT 0 CHECK (is_one_way IN (0, 1)),
  is_blocked INTEGER NOT NULL DEFAULT 0 CHECK (is_blocked IN (0, 1)),
  road_name TEXT,
  geometry TEXT
);
CREATE INDEX IF NOT EXISTS idx_edge_from ON edge(from_node_id);
CREATE INDEX IF NOT EXISTS idx_edge_to ON edge(to_node_id);

CREATE TABLE IF NOT EXISTS traffic_rule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day_type TEXT NOT NULL CHECK (day_type IN ('weekday', 'weekend')),
  start_hour INTEGER NOT NULL CHECK (start_hour BETWEEN 0 AND 23),
  end_hour INTEGER NOT NULL CHECK (end_hour BETWEEN 0 AND 24),
  multiplier REAL NOT NULL CHECK (multiplier > 0)
);

CREATE TABLE IF NOT EXISTS category (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  icon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id INTEGER NOT NULL REFERENCES category(id),
  node_id INTEGER NOT NULL REFERENCES node(id) ON DELETE RESTRICT,
  venue_name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
  is_free INTEGER NOT NULL DEFAULT 1 CHECK (is_free IN (0, 1)),
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  image_url TEXT,
  organizer_name TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  website_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_by INTEGER NOT NULL REFERENCES "user"(id),
  deleted_at TEXT,
  CHECK (end_at > start_at)
);
CREATE INDEX IF NOT EXISTS idx_event_status_start ON event(status, start_at);
CREATE INDEX IF NOT EXISTS idx_event_node ON event(node_id);
CREATE INDEX IF NOT EXISTS idx_event_category ON event(category_id);

CREATE TABLE IF NOT EXISTS event_tag (
  event_id INTEGER NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (event_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_event_tag_tag ON event_tag(tag);

CREATE TABLE IF NOT EXISTS rsvp (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('going', 'waitlisted')),
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC},
  UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_rsvp_event_status ON rsvp(event_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_rsvp_user ON rsvp(user_id);

CREATE TABLE IF NOT EXISTS favorite (
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE IF NOT EXISTS review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC},
  UNIQUE (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS saved_place (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (label IN ('home', 'school', 'work', 'custom')),
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  node_id INTEGER REFERENCES node(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_saved_place_user ON saved_place(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_saved_place_label ON saved_place(user_id, label) WHERE label <> 'custom';

CREATE TABLE IF NOT EXISTS notification (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  body TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0 CHECK (read IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC},
  event_id INTEGER REFERENCES event(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notification_user_read ON notification(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notification_event_type ON notification(user_id, event_id, type);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id INTEGER,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);

CREATE TABLE IF NOT EXISTS password_reset (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0, 1))
);
`;

function add_column_if_missing(database: Db, table: string, column: string, definition: string): void {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((item) => item.name === column)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

export function apply_schema(database: Db): void {
  database.exec(SCHEMA_SQL);
  add_column_if_missing(database, 'user', 'phone', 'TEXT');
  add_column_if_missing(database, 'user', 'avatar', 'TEXT');
  add_column_if_missing(database, 'node', 'region', 'TEXT');
  add_column_if_missing(database, 'edge', 'geometry', 'TEXT');
}
