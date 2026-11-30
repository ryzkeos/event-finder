# real road data

put openstreetmap road exports here as `.json` files. each file becomes one area (region) in the app. the file name is the area name, so `school_area.json` shows up as "School Area".

the seed script needs at least one json file here. it has no built in sample town, so every road and venue comes from your files.

## how to export an area

each export holds the roads and the named places (schools, universities, parks, courts, halls) around one landmark. the seed script puts the sample events on those real places.

1. open https://overpass-turbo.eu
2. paste one of the queries below, press run, then export and "download as raw OSM data".
3. save the file here with the area name, for example `plv_area.json`.

query for the area around Pamantasan ng Lungsod ng Valenzuela:

```
[out:json][timeout:90];
nwr["name"="Pamantasan ng Lungsod ng Valenzuela"]->.anchor;
(
  way(around.anchor:1500)["highway"~"^(motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|road)$"];
  nwr(around.anchor:1500)["name"]["amenity"~"^(university|college|school|community_centre|theatre|events_venue|townhall|arts_centre)$"];
  nwr(around.anchor:1500)["name"]["leisure"~"^(pitch|sports_centre|stadium|sports_hall|park)$"];
);
out center body;
>;
out skel qt;
```

for the other areas, change only the first line after `[out:json]`:

- people's park: `nwr["name"~"People.s Park"]->.anchor;` save as `peoples_park.json`
- city hall area (more schools and courts): `nwr["name"~"Valenzuela City Hall"]->.anchor;` save as `city_hall_area.json`

to export a whole city or town instead of the area around a landmark, use the area name:

```
[out:json][timeout:120];
area["name"~"Valenzuela"]["boundary"="administrative"]["admin_level"="6"]->.a;
(
  way(area.a)["highway"~"^(motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|road)$"];
  nwr(area.a)["name"]["amenity"~"^(university|college|school|community_centre|theatre|events_venue|townhall|arts_centre)$"];
  nwr(area.a)["name"]["leisure"~"^(pitch|sports_centre|stadium|sports_hall|park)$"];
);
out center body;
>;
out skel qt;
```

if a query returns nothing, search the place name in overpass turbo first and use the exact name you see there. you can also use any other landmark, and each file becomes its own area.

## load it

- fresh database with these areas and the sample events placed on your venues: `npm run seed:reset`
- add one area to an existing database (no events are touched): `npm run import_osm -- --file osm/town_center.json --region "Town Center"` and restart the backend.

## what the importer does

- named places become venues. each is placed on the nearest road junction (within 600 m) and events pick venues that match their type, so people's park gets the singing, game developing and basketball events.
- roads become edges, intersections become nodes, and each edge keeps its curve so routes follow the street shape on the map.
- one-way streets and roundabouts become one-way edges. footpaths, cycleways and steps are left out, so walking, biking and driving all use the same roads.
- small disconnected pieces are dropped, and only the largest connected network in each file is kept.
- areas are separate networks. a route cannot cross from one area to another unless you draw roads between them in the graph editor.
