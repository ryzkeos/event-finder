# Event Horizon

Find events near you and plan the route, powered by a weighted road graph.

## About

Event Horizon is a local school project for finding events and planning the route to them. Every route, travel time and trip order comes from one graph module. Places and junctions are nodes, road segments are weighted edges, and the graph knows walk, bike and drive times, one way roads, closed roads and traffic that changes through the day.

The map uses Leaflet with marker clustering. If the map tiles fail to load, for example when the app is offline, the app switches to a graph view drawn as nodes and edges on an svg canvas, so the app keeps working either way. Real roads can be imported from OpenStreetMap exports, and each import becomes an area that can be switched between on the map, with the place names read from the export so the venues sit on the right buildings.

Visitors can browse events with filters for category, date, price, rating, tags and distance, open the details sheet, see up to three routes with a leave by time, join an event or waitlist for it, save it, share it and leave a review. Signed in users get their own plans, a trip planner, saved places, alerts and in app notifications. Admins manage the events with image upload and click to pin snapping, edit the graph, set the traffic rules and categories, moderate the reviews, watch the dashboard, export CSV files and read the audit log. The interface has light and dark themes.

The backend is Node and Express with TypeScript over a local SQLite file. The frontend is React, TypeScript and Vite. The backend runs on port 4004 and the frontend on 6004, and both accept requests from other devices on the local network.

## Credits

- Author: ryzkeos
- Published: November 23, 2026
- Built with: React, TypeScript, Vite, Node.js, Express, SQLite, Leaflet, OpenStreetMap

## Version history

### v0.1 (2026-11-22) Project Setup And Graph Module

- Set up the project, the data model and the graph module.
- Added auth and the seed script.

### v0.2 (2026-11-23) User API

- Added the user api for events, routes, rsvp and waitlist, reviews, saved places, trips and notifications.

### v0.3 (2026-11-24) Admin API

- Added the admin api for events, uploads, the graph editor, traffic rules, categories, moderation, the dashboard, the exports and the audit log.

### v0.4 (2026-11-24) Frontend

- Added the React frontend for users and admins, the Leaflet map with the offline graph view fallback, and the light and dark themes.

### v0.5 (2026-11-24) Real Road Data

- Added the road data import from OpenStreetMap exports, the roads keep their curve and the area picker.

### v0.6 (2026-11-25) Event Horizon

- Renamed the app to Event Horizon.
- Made the interface and the sample data follow one style: title case for one or two sentences or phrases, sentence case for three or more.

### v0.7 (2026-11-25) Valenzuela Venues

- Set the events and the venues in Valenzuela City. The importer reads the real place names from the export, and the sample events are contests and concerts.

### v0.8 (2026-11-25) Screens And Ports

- Added the sign in and sign up pages, the explore page with the filters, the details sheet, the routes, the rsvp and waitlist, the save and share actions, the plans with reviews, the trip planner, the saved places, the alerts and the admin area.
- Moved the app to ports 4004 and 6004 on 0.0.0.0.

### v0.9 (2026-11-26) Interface Polish

- Styled the table alignment, the page actions, the detail rows, the admin tabs and the empty states, and kept the long text on one line with an ellipsis.
- Redrew the logo as a monochrome mark and added the favicon.
- Hid the native password reveal and the native date picker icon, themed the scrollbars, the autofill and the form control accents.
- Allowed the private network origins on the frontend port.

### v0.10 (2026-11-29) Account Menu

- Replaced the logout button with an account menu that shows the profile info and has Home, Profile and Logout.
- Added a profile page.

### v0.11 (2026-11-30) Profile Edit

- You can add, change or remove your photo on the profile page, and edit your name, email, phone and password there.
- The account menu now shows one button per row.

### v0.12 (2026-11-30) Real Data Only

- The seed now builds the roads, venues and sample events only from your OpenStreetMap files in `backend/osm/`. The made up sample town is gone, and the seed stops with a clear message when the folder has no json files.
- Renamed `backend/osm_data` to `backend/osm` and added a query that exports a whole city by its name.
- The profile photo card shows your full details, and the information and password cards always have the same height.

### v0.13 (2026-11-30) Login Art

- The left side of the sign in and sign up pages is now a live route map: three event pins with travel times, a pulsing reach ring around you and lights moving along the roads. It follows the light and dark themes and stops moving when reduced motion is on.
