# event-finder

find events near you and plan the route, powered by a weighted road graph.

## About

event-finder is a local school project. It is an event finder where every route, travel time and trip order comes from one graph module: places and junctions are nodes, road segments are weighted edges. The graph supports walk, bike and drive times, one way roads, closed roads and time of day traffic.

Stack: react, typescript and vite on the frontend. node, express, typescript and a local sqlite file on the backend. Maps use leaflet and need internet for tiles, with a planned offline graph view as a fallback.

Phase 1 covers project setup, the data model, the graph module and auth. Phase 2 adds the user api: events, routes, rsvp with waitlist, favorites, reviews, saved places, trips and in app notifications. The admin api and all screens come in later phases.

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

## Usage

Backend (port 4000):

```
cd backend
npm run dev
```

Frontend (port 5173, proxies `/api` to the backend):

```
cd frontend
npm run dev
```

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
- `GET /api/graph`, `GET /api/graph/snap?lat=&lng=`

Reminders (starting soon, leave by time) run every minute inside the server. The leave by reminder uses the user's home saved place (or their first saved place) and `REMINDER_MODE`.

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Credits

Author: ryzkeos

Published: 2026-11-23

## Version history

- v0.1: project setup, data model, graph module, auth, seed script
- v0.2: user api for events, routes, rsvp and waitlist, reviews, saved places, trips and notifications
