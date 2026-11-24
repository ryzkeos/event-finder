# real road data

put openstreetmap road exports here as `.json` files. each file becomes one area (region) in the app. the file name is the area name, so `school_area.json` shows up as "School Area".

when this folder has no json files, the seed script uses the made-up sample town instead.

## how to export an area

1. open https://overpass-turbo.eu and zoom the map to the area you want (about 2 km across is a good size).
2. paste this query. the `{{bbox}}` part fills in the visible map area by itself.

```
[out:json][timeout:60];
way["highway"~"^(motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|road)$"]({{bbox}});
(._;>;);
out body;
```

3. press run, then export, then "download as raw OSM data". save the file here, for example `school_area.json`.

## load it

- fresh database with these areas: `npm run seed:reset`
- add one area to an existing database (no events are touched): `npm run import_osm -- --file osm_data/town_center.json --region "Town Center"` and restart the backend.

## what the importer does

- roads become edges, intersections become nodes, and each edge keeps its curve so routes follow the street shape on the map.
- one-way streets and roundabouts become one-way edges. footpaths, cycleways and steps are left out, so walking, biking and driving all use the same roads.
- small disconnected pieces are dropped, and only the largest connected network in each file is kept.
- areas are separate networks. a route cannot cross from one area to another unless you draw roads between them in the graph editor.
