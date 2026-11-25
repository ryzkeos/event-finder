import fs from 'node:fs';
import path from 'node:path';
import type { Db } from '../db/connection.js';
import { parse_overpass, parse_venues, spread_pick, type ImportedGraph, type OsmExport, type OsmVenue } from '../graph/osm_import.js';
import { times_from_distance } from '../graph/index.js';

export const OSM_DIR = path.resolve(import.meta.dirname, '../../osm_data');

export interface OsmRegion {
  region: string;
  graph: ImportedGraph;
  venues: (OsmVenue & { node_key: string })[];
}

export function region_name_from_file(file: string): string {
  return path
    .basename(file, path.extname(file))
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function read_region(file: string, region?: string): OsmRegion {
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as OsmExport;
  if (!Array.isArray(data.elements)) throw new Error(`${file} is not an overpass json export (missing "elements")`);
  const graph = parse_overpass(data);
  if (graph.nodes.length < 2 || graph.edges.length < 1) throw new Error(`${file} has no usable roads. check that the export includes highway ways and their nodes`);
  return { region: region ?? region_name_from_file(file), graph, venues: parse_venues(data, graph) };
}

export function load_osm_regions(): OsmRegion[] {
  if (!fs.existsSync(OSM_DIR)) return [];
  return fs
    .readdirSync(OSM_DIR)
    .filter((name) => name.toLowerCase().endsWith('.json'))
    .sort()
    .map((name) => read_region(path.join(OSM_DIR, name)));
}

export function insert_region(db: Db, region: OsmRegion, node_type: (key: string) => 'junction' | 'venue' = () => 'junction', rename: (key: string) => string | undefined = () => undefined): Map<string, number> {
  const ids = new Map<string, number>();
  const insert_node = db.prepare('INSERT INTO node (name, lat, lng, type, region) VALUES (?, ?, ?, ?, ?)');
  for (const node of region.graph.nodes) {
    const result = insert_node.run(rename(node.key) ?? node.name, node.lat, node.lng, node_type(node.key), region.region);
    ids.set(node.key, Number(result.lastInsertRowid));
  }
  const insert_edge = db.prepare(
    `INSERT INTO edge (from_node_id, to_node_id, distance_m, walk_time_s, bike_time_s, drive_time_s, is_one_way, is_blocked, road_name, geometry)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  );
  for (const edge of region.graph.edges) {
    const times = times_from_distance(edge.distance_m);
    insert_edge.run(ids.get(edge.from_key), ids.get(edge.to_key), edge.distance_m, times.walk_time_s, times.bike_time_s, times.drive_time_s, edge.is_one_way ? 1 : 0, edge.road_name, JSON.stringify(edge.geometry));
  }
  return ids;
}

export function pick_venues(regions: OsmRegion[], count: number): { region: OsmRegion; key: string }[] {
  const per_region = regions.map((region) => spread_pick(region.graph.nodes, Math.ceil(count / regions.length) + 2));
  const picked: { region: OsmRegion; key: string }[] = [];
  for (let round = 0; picked.length < count; round += 1) {
    let added = false;
    regions.forEach((region, index) => {
      const node = per_region[index][round];
      if (node && picked.length < count) {
        picked.push({ region, key: node.key });
        added = true;
      }
    });
    if (!added) break;
  }
  return picked;
}

export interface VenueWish {
  key: string;
  kinds: string[];
  match?: string;
}

export interface VenueAssignment {
  region: OsmRegion;
  node_key: string;
  name: string;
}

export function assign_venues(regions: OsmRegion[], wishes: VenueWish[]): Map<string, VenueAssignment> | null {
  const all = regions.flatMap((region) => region.venues.map((venue) => ({ region, ...venue })));
  if (all.length === 0) return null;
  const used = new Map<string, number>();
  const result = new Map<string, VenueAssignment>();
  for (const wish of wishes) {
    const pattern = wish.match ? new RegExp(wish.match, 'i') : null;
    const rank = (venue: (typeof all)[number]) => {
      const kind_rank = wish.kinds.indexOf(venue.kind);
      return (pattern && pattern.test(venue.name) ? 0 : 1000) + (kind_rank === -1 ? 100 : kind_rank) + (used.get(`${venue.region.region}:${venue.node_key}`) ?? 0) * 10;
    };
    const best = [...all].sort((a, b) => rank(a) - rank(b))[0];
    const slot = `${best.region.region}:${best.node_key}`;
    used.set(slot, (used.get(slot) ?? 0) + 1);
    result.set(wish.key, { region: best.region, node_key: best.node_key, name: best.name });
  }
  return result;
}
