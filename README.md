# event-finder

find events near you and plan the route, powered by a weighted road graph.

## About

event-finder is a local school project. It is an event finder where every route, travel time and trip order comes from one graph module: places and junctions are nodes, road segments are weighted edges. The graph supports walk, bike and drive times, one way roads, closed roads and time of day traffic.

Stack: react, typescript and vite on the frontend. node, express, typescript and a local sqlite file on the backend. Maps use leaflet and need internet for tiles, with a planned offline graph view as a fallback.

Phase 1 covers project setup, the data model, the graph module and auth. The event, admin and user screens come in later phases.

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

Phase 1 api:

- `GET /api/health`
- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/role` (admin only)
- `POST /api/auth/password_reset/request` and `/confirm`: not secure draft stub, off unless `PASSWORD_RESET_ENABLED=true`

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Credits

Author: ryzkeos

Published: 2026-11-23

## Version history

- v0.1: project setup, data model, graph module, auth, seed script
