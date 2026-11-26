# Event Horizon

find events near you and plan the route, powered by a weighted road graph.

## About

Event Horizon is a local school project. It is an event finder where every route, travel time and trip order comes from one graph module: places and junctions are nodes, road segments are weighted edges. The graph supports walk, bike and drive times, one way roads, closed roads and time of day traffic.

Stack: react, typescript and vite on the frontend. node, express, typescript and a local sqlite file on the backend. Maps use leaflet with marker clustering. If map tiles fail to load (for example offline), the app switches to a graph view drawn as nodes and edges on an svg canvas, so everything keeps working.

Phase 1 covers project setup, the data model, the graph module and auth. Phase 2 adds the user api: events, routes, rsvp with waitlist, favorites, reviews, saved places, trips and in app notifications. Phase 3 adds the admin api: event management with image upload, graph editor, traffic rules, categories, review moderation, dashboard, csv export, audit log and graph check. Phase 4 adds the screens: sign in and sign up, explore (map or graph, filters, clustered pins, details bottom sheet, routes with leave by time, join and waitlist, save, share link), my plans with reviews, trip planner, saved places, alerts, and the admin area (dashboard, events table with bulk actions and csv export, event form with click to pin snapping and image upload, graph editor, traffic rules, categories, reviews, users, audit log, graph check). The interface has light and dark themes.

## Installation

Requires node 22 or newer.

```
cd backend
cp .env.example .env
npm install
```

Open `.env` and set `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` (8 to 72 characters each). Then create the database and sample data:

```
npm run seed
```

Use `npm run seed:reset` to wipe the database and seed again.

```
cd ../frontend
npm install
```

## Real roads

The seed graph is a made-up town by default. To match the map tiles, export real roads from OpenStreetMap and drop the files into `backend/osm_data/`. See `backend/osm_data/README.md` for the steps. Each file becomes an area you can switch between on the map.

## Usage

Backend (port 4004, host 0.0.0.0):

```
cd backend
npm run dev
```

Frontend (port 6004, host 0.0.0.0, proxies `/api` to the backend):

```
cd frontend
npm run dev
```

To open the app from another device, use `http://<your ip>:6004`. The backend accepts any private network address (10.x, 172.16-31.x, 192.168.x, 100.64-127.x) on the frontend port by default. Set `CORS_ALLOW_LAN=false` to turn this off, or list exact origins in `CORS_ORIGINS`.

Backend scripts: `dev`, `build`, `start`, `typecheck`, `migrate`, `seed`, `seed:reset`.

The seed creates one admin (`SEED_ADMIN_EMAIL`), six sample users (`ana@example.test` and others, using `SEED_USER_PASSWORD`), a 40 node and 70 edge town graph, two traffic rules and 15 sample events.

Api (all routes except health, signup, login and logout need a login):

- `GET /api/health`
- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/role` (admin only)
- `POST /api/auth/password_reset/request` and `/confirm`: not secure draft stub, off unless `PASSWORD_RESET_ENABLED=true`
- `GET /api/events` and `GET /api/events/map`: filters `q`, `category_ids`, `date_range` (today, this_week, this_weekend, custom with `from` and `to`), `phase`, `is_free`, `price_min`, `price_max`, `min_rating`, `tags`, `radius_m`, `max_minutes`, `by_route`, `mode`, `depart_at`, `sort` (nearest, soonest, shortest_route_time, highest_rated), `page`, `page_size`. Location filters need a start: `saved_place_id`, `node_id`, or `lat` and `lng`.
- `GET /api/events/:id`, `GET /api/events/:id/routes` (up to 3 routes, leave by time, `no_route` flag)
- `POST` and `DELETE /api/events/:id/rsvp`, `PUT` and `DELETE /api/events/:id/favorite`, `POST /api/events/:id/reviews`
- `GET /api/me/favorites`, `/api/me/rsvps`, `/api/me/history`, `POST /api/me/trip`
- `GET`, `POST` `/api/me/places`, `PATCH`, `DELETE /api/me/places/:id`
- `GET /api/me/notifications`, `POST /api/me/notifications/:id/read`, `POST /api/me/notifications/read_all`
- `GET /api/graph`, `GET /api/graph/snap?lat=&lng=`, `GET /api/categories`

Admin api (admin role only, every write goes to the audit log):

- `GET`, `POST /api/admin/events`, `GET`, `PATCH`, `DELETE /api/admin/events/:id` (soft delete), `POST /api/admin/events/:id/publish`, `/cancel`, `POST /api/admin/events/bulk` with `action` publish, cancel or delete
- `POST /api/admin/uploads` (multipart field `image`, jpg, png, gif or webp, checked by file signature, size limit `MAX_UPLOAD_MB`), files are served from `/uploads/`
- `GET /api/admin/graph/verify`, `POST /api/admin/graph/nodes`, `PATCH`, `DELETE /api/admin/graph/nodes/:id`, `POST /api/admin/graph/edges`, `PATCH`, `DELETE /api/admin/graph/edges/:id`
- `GET`, `POST /api/admin/traffic_rules`, `PATCH`, `DELETE /api/admin/traffic_rules/:id`
- `GET`, `POST /api/admin/categories`, `PATCH`, `DELETE /api/admin/categories/:id`
- `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id` with `is_hidden`
- `GET /api/admin/dashboard`, `GET /api/admin/audit_log`
- `GET /api/admin/export/events.csv`, `/rsvps.csv`, `/reviews.csv`

An event is free exactly when its price is 0. Admin edits to a published event notify everyone who has an rsvp or favorite, and raising capacity promotes the waitlist.

Reminders (starting soon, leave by time) run every minute inside the server. The leave by reminder uses the user's home saved place (or their first saved place) and `REMINDER_MODE`.

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Credits

Author: ryzkeos

Published: 2026-11-23

## Version history

- v0.1: project setup, data model, graph module, auth, seed script
- v0.2: user api for events, routes, rsvp and waitlist, reviews, saved places, trips and notifications
- v0.3: admin api for events, uploads, graph editor, traffic rules, categories, moderation, dashboard, export and audit log
- v0.4: react frontend for users and admins, leaflet map with offline graph view fallback, light and dark themes
- v0.5: real road data import from openstreetmap exports (see backend/osm_data), roads keep their curve, area picker
- v0.6: renamed to Event Horizon, interface and sample data text follow one style: title case for one or two sentences or phrases, sentence case for three or more sentences
- v0.7: events and venues are now set in valenzuela city: the importer reads real place names (schools, courts, parks, halls) from the export, and the sample events are contests and concerts
