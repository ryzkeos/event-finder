# Installation

How to set up and run EventFinder.

## Prerequisites

- Node.js 22 or newer and npm.
- No database server is needed. The backend uses a local SQLite file.

## Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set at least:

| Variable | What it does |
| --- | --- |
| `SEED_ADMIN_EMAIL` | the email of the first admin, created by `npm run seed` |
| `SEED_ADMIN_PASSWORD` | the password of that admin, change it |
| `SEED_ADMIN_NAME` | the display name of that admin |
| `SEED_USER_PASSWORD` | the password of the seeded users |
| `CORS_ORIGINS` | the browser origins allowed by cors |
| `CORS_ALLOW_LAN` | `true` lets other devices on the network use the app |
| `MAX_UPLOAD_MB` | the upload limit, 5 MB by default |

Then, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

## Run

```bash
# backend
cd backend
npm run migrate
npm run seed
npm run dev

# frontend, in a second terminal
cd frontend
npm run dev
```

- Backend: http://localhost:4004
- Frontend: http://localhost:6004
- The frontend proxies `/api` to the backend, so another device on the network only needs port 6004.
- The database is `backend/data/event_finder.sqlite` and the uploads are in `backend/uploads`.
- `npm run seed:reset` wipes the database and rebuilds it.

## Road data

The venue map and the travel times come from OpenStreetMap exports kept in `backend/osm_data`.

1. Open https://overpass-turbo.eu and run one of the queries in `backend/osm_data/README.md`.
2. Export the result as "raw OSM data" and save it in `backend/osm_data/` with the area name, for example `plv_area.json`. Each file becomes one area in the app.
3. Load it:

```bash
cd backend
npm run import_osm -- --file osm_data/plv_area.json --region "PLV"
```

Then restart the backend. A fresh database with the areas is built with `npm run seed:reset`.

## Checks

```bash
cd backend && npm run typecheck
cd frontend && npm run typecheck && npm run build
```

## Notes

- The password reset is off by default. Turn it on with `PASSWORD_RESET_ENABLED=true` when you need it.
- The times are stored in UTC and shown in `APP_TIMEZONE`.
- The SQLite file, the uploads and the osm exports are local and are not committed.
