import { haversine_m, round_distance } from './weights.js';
import type { LatLng } from './types.js';

interface OsmNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
}

interface OsmWay {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: Record<string, string>;
}

export interface OsmExport {
  elements: (OsmNode | OsmWay | { type: string })[];
}

export interface ImportedNode {
  key: string;
  name: string;
  lat: number;
  lng: number;
}

export interface ImportedEdge {
  from_key: string;
  to_key: string;
  road_name: string;
  distance_m: number;
  is_one_way: boolean;
  geometry: LatLng[];
}

export interface ImportedGraph {
  nodes: ImportedNode[];
  edges: ImportedEdge[];
  stats: { ways: number; skipped_ways: number; dropped_islands: number };
}

export const ROAD_QUERY_TYPES = [
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'road',
];

const HIGHWAY_LABEL: Record<string, string> = {
  residential: 'Residential road',
  living_street: 'Residential road',
  unclassified: 'Local road',
  tertiary: 'Tertiary road',
  secondary: 'Secondary road',
  primary: 'Primary road',
  trunk: 'Main road',
};

function is_one_way(tags: Record<string, string>): 'forward' | 'reverse' | null {
  const value = (tags.oneway ?? '').toLowerCase();
  if (value === '-1' || value === 'reverse') return 'reverse';
  if (value === 'yes' || value === 'true' || value === '1') return 'forward';
  if (tags.junction === 'roundabout' && value !== 'no') return 'forward';
  return null;
}

function path_length(points: LatLng[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += haversine_m(points[index - 1][0], points[index - 1][1], points[index][0], points[index][1]);
  }
  return total;
}

export function parse_overpass(data: OsmExport): ImportedGraph {
  const coords = new Map<number, LatLng>();
  const ways: OsmWay[] = [];
  for (const element of data.elements) {
    if (element.type === 'node') {
      const node = element as OsmNode;
      coords.set(node.id, [node.lat, node.lon]);
    } else if (element.type === 'way') {
      ways.push(element as OsmWay);
    }
  }

  const usable = ways.filter((way) => {
    const highway = way.tags?.highway;
    return highway && ROAD_QUERY_TYPES.includes(highway) && way.nodes.length >= 2 && way.tags?.area !== 'yes';
  });

  const use_count = new Map<number, number>();
  for (const way of usable) {
    way.nodes.forEach((id, index) => {
      const ends = index === 0 || index === way.nodes.length - 1;
      use_count.set(id, (use_count.get(id) ?? 0) + (ends ? 2 : 1));
    });
  }
  const is_junction = (id: number) => (use_count.get(id) ?? 0) >= 2;

  const edges: ImportedEdge[] = [];
  let skipped = 0;
  const seen_pairs = new Set<string>();

  for (const way of usable) {
    const tags = way.tags ?? {};
    const road_name = tags.name ?? tags.ref ?? HIGHWAY_LABEL[tags.highway] ?? 'Road';
    const direction = is_one_way(tags);
    let segment: number[] = [way.nodes[0]];
    let made_any = false;

    for (let index = 1; index < way.nodes.length; index += 1) {
      segment.push(way.nodes[index]);
      const at_end = index === way.nodes.length - 1;
      if (!at_end && !is_junction(way.nodes[index])) continue;

      const points = segment.map((id) => coords.get(id)).filter((point): point is LatLng => Boolean(point));
      const from_id = segment[0];
      const to_id = segment[segment.length - 1];
      if (points.length === segment.length && from_id !== to_id && points.length >= 2) {
        const oriented = direction === 'reverse' ? [...points].reverse() : points;
        const [a, b] = direction === 'reverse' ? [to_id, from_id] : [from_id, to_id];
        const pair = `${Math.min(a, b)}:${Math.max(a, b)}:${direction ? 1 : 0}:${road_name}`;
        if (!seen_pairs.has(pair)) {
          seen_pairs.add(pair);
          edges.push({
            from_key: `osm_${a}`,
            to_key: `osm_${b}`,
            road_name,
            distance_m: Math.max(round_distance(path_length(oriented)), 1),
            is_one_way: direction !== null,
            geometry: oriented,
          });
          made_any = true;
        }
      } else {
        skipped += 1;
      }
      segment = [to_id];
    }
    if (!made_any && way.nodes.length < 2) skipped += 1;
  }

  const parent = new Map<string, string>();
  const find = (key: string): string => {
    let root = key;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let current = key;
    while (parent.get(current) !== root) {
      const next = parent.get(current)!;
      parent.set(current, root);
      current = next;
    }
    return root;
  };
  for (const edge of edges) {
    for (const key of [edge.from_key, edge.to_key]) if (!parent.has(key)) parent.set(key, key);
    parent.set(find(edge.from_key), find(edge.to_key));
  }
  const sizes = new Map<string, number>();
  for (const key of parent.keys()) sizes.set(find(key), (sizes.get(find(key)) ?? 0) + 1);
  const largest = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const kept_edges = edges.filter((edge) => find(edge.from_key) === largest);
  const kept_keys = new Set(kept_edges.flatMap((edge) => [edge.from_key, edge.to_key]));

  const names_at = new Map<string, Set<string>>();
  for (const edge of kept_edges) {
    for (const key of [edge.from_key, edge.to_key]) {
      if (!names_at.has(key)) names_at.set(key, new Set());
      names_at.get(key)!.add(edge.road_name);
    }
  }

  const nodes: ImportedNode[] = [...kept_keys].map((key) => {
    const [lat, lng] = coords.get(Number(key.slice(4)))!;
    const names = [...(names_at.get(key) ?? [])].filter((name) => !Object.values(HIGHWAY_LABEL).includes(name) && name !== 'Road');
    const name = names.length >= 2 ? `${names[0]} and ${names[1]}` : names.length === 1 ? `${names[0]} junction` : 'Junction';
    return { key, name, lat, lng };
  });

  return { nodes, edges: kept_edges, stats: { ways: usable.length, skipped_ways: skipped, dropped_islands: sizes.size - 1 } };
}

export function spread_pick<T extends { lat: number; lng: number }>(items: T[], count: number): T[] {
  if (items.length <= count) return [...items];
  const picked: T[] = [items[Math.floor(items.length / 2)]];
  const distance = new Array<number>(items.length).fill(Number.POSITIVE_INFINITY);
  while (picked.length < count) {
    const last = picked[picked.length - 1];
    let best = 0;
    let best_distance = -1;
    items.forEach((item, index) => {
      distance[index] = Math.min(distance[index], haversine_m(item.lat, item.lng, last.lat, last.lng));
      if (distance[index] > best_distance) {
        best_distance = distance[index];
        best = index;
      }
    });
    picked.push(items[best]);
  }
  return picked;
}

export type VenueKind = 'university' | 'school' | 'court' | 'park' | 'hall' | 'arena';

export interface OsmVenue {
  name: string;
  kind: VenueKind;
  lat: number;
  lng: number;
}

interface OsmPoi {
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export function venue_kind(tags: Record<string, string>): VenueKind | null {
  const amenity = tags.amenity;
  const leisure = tags.leisure;
  if (amenity === 'university' || amenity === 'college') return 'university';
  if (amenity === 'school') return 'school';
  if (amenity === 'community_centre' || amenity === 'theatre' || amenity === 'events_venue' || amenity === 'townhall' || amenity === 'arts_centre') return 'hall';
  if (leisure === 'park') return 'park';
  if (leisure === 'stadium' || leisure === 'sports_hall' || leisure === 'sports_centre') return 'arena';
  if (leisure === 'pitch') return 'court';
  return null;
}

export function parse_venues(data: OsmExport, graph: ImportedGraph, max_snap_m = 600): (OsmVenue & { node_key: string })[] {
  const found: (OsmVenue & { node_key: string })[] = [];
  const seen = new Set<string>();
  for (const element of data.elements as OsmPoi[]) {
    const tags = element.tags;
    if (!tags?.name || tags.highway) continue;
    const kind = venue_kind(tags);
    if (!kind) continue;
    const lat = element.center?.lat ?? element.lat;
    const lng = element.center?.lon ?? element.lon;
    if (lat === undefined || lng === undefined) continue;
    const id = `${kind}:${tags.name.toLowerCase()}`;
    if (seen.has(id)) continue;
    let best: ImportedNode | null = null;
    let best_distance = Number.POSITIVE_INFINITY;
    for (const node of graph.nodes) {
      const distance = haversine_m(lat, lng, node.lat, node.lng);
      if (distance < best_distance) {
        best_distance = distance;
        best = node;
      }
    }
    if (!best || best_distance > max_snap_m) continue;
    seen.add(id);
    found.push({ name: tags.name, kind, lat, lng, node_key: best.key });
  }
  return found;
}
