import type { Db } from '../db/connection.js';
import { bad_request } from '../utils/app_error.js';
import {
  TRAVEL_MODES,
  type Arc,
  type GraphEdge,
  type GraphNode,
  type GraphState,
  type NearestNode,
  type TrafficRule,
  type TravelMode,
} from './types.js';
import { haversine_m, is_valid_weight } from './weights.js';

interface EdgeRow {
  id: number;
  from_node_id: number;
  to_node_id: number;
  distance_m: number | null;
  walk_time_s: number | null;
  bike_time_s: number | null;
  drive_time_s: number | null;
  is_one_way: number;
  is_blocked: number;
  road_name: string | null;
  geometry: string | null;
}

function parse_geometry(raw: string | null): GraphEdge['geometry'] {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length >= 2 ? (parsed as GraphEdge['geometry']) : null;
  } catch {
    return null;
  }
}

let current_db: Db | null = null;
let state: GraphState | null = null;

export function get_db(): Db {
  if (!current_db) throw new Error('graph module is not initialized');
  return current_db;
}

export function get_state(): GraphState {
  if (!state) throw new Error('graph module is not initialized');
  return state;
}

export function init_graph(database: Db): GraphState {
  current_db = database;
  return rebuild_graph();
}

function build_arc(edge: GraphEdge, from: number, to: number, reverse: boolean): Arc {
  return {
    arc_id: edge.id * 2 + (reverse ? 1 : 0),
    edge_id: edge.id,
    from,
    to,
    distance_m: edge.distance_m ?? Number.NaN,
    time_s: {
      walk: edge.walk_time_s ?? Number.NaN,
      bike: edge.bike_time_s ?? Number.NaN,
      drive: edge.drive_time_s ?? Number.NaN,
    },
    is_blocked: edge.is_blocked,
    road_name: edge.road_name,
  };
}

function compute_min_time_per_meter(
  nodes: Map<number, GraphNode>,
  edges: Map<number, GraphEdge>,
): Record<TravelMode, number> {
  const result: Record<TravelMode, number> = { walk: Infinity, bike: Infinity, drive: Infinity };

  for (const edge of edges.values()) {
    const from = nodes.get(edge.from_node_id);
    const to = nodes.get(edge.to_node_id);
    if (!from || !to) continue;
    const straight_m = haversine_m(from.lat, from.lng, to.lat, to.lng);
    if (straight_m <= 0) continue;

    for (const mode of TRAVEL_MODES) {
      const time_s = edge[`${mode}_time_s` as const];
      if (!is_valid_weight(time_s)) continue;
      result[mode] = Math.min(result[mode], time_s / straight_m);
    }
  }

  for (const mode of TRAVEL_MODES) {
    if (!Number.isFinite(result[mode])) result[mode] = 0;
  }
  return result;
}

export function rebuild_graph(): GraphState {
  const database = get_db();

  const node_rows = database
    .prepare('SELECT id, name, lat, lng, type, region FROM node ORDER BY id')
    .all() as GraphNode[];
  const edge_rows = database
    .prepare(
      `SELECT id, from_node_id, to_node_id, distance_m, walk_time_s, bike_time_s, drive_time_s,
              is_one_way, is_blocked, road_name, geometry
       FROM edge ORDER BY id`,
    )
    .all() as EdgeRow[];
  const traffic_rules = database
    .prepare('SELECT id, day_type, start_hour, end_hour, multiplier FROM traffic_rule ORDER BY id')
    .all() as TrafficRule[];

  const nodes = new Map<number, GraphNode>();
  const adjacency = new Map<number, Arc[]>();
  for (const node of node_rows) {
    nodes.set(node.id, node);
    adjacency.set(node.id, []);
  }

  const edges = new Map<number, GraphEdge>();
  for (const row of edge_rows) {
    if (!nodes.has(row.from_node_id) || !nodes.has(row.to_node_id)) continue;

    const edge: GraphEdge = {
      id: row.id,
      from_node_id: row.from_node_id,
      to_node_id: row.to_node_id,
      distance_m: row.distance_m,
      walk_time_s: row.walk_time_s,
      bike_time_s: row.bike_time_s,
      drive_time_s: row.drive_time_s,
      is_one_way: row.is_one_way === 1,
      is_blocked: row.is_blocked === 1,
      road_name: row.road_name,
      geometry: parse_geometry(row.geometry),
    };
    edges.set(edge.id, edge);

    adjacency.get(edge.from_node_id)!.push(build_arc(edge, edge.from_node_id, edge.to_node_id, false));
    if (!edge.is_one_way) {
      adjacency.get(edge.to_node_id)!.push(build_arc(edge, edge.to_node_id, edge.from_node_id, true));
    }
  }

  state = {
    nodes,
    edges,
    adjacency,
    traffic_rules,
    min_time_per_meter: compute_min_time_per_meter(nodes, edges),
  };
  return state;
}

export function get_node(node_id: number): GraphNode | undefined {
  return get_state().nodes.get(node_id);
}

export function get_graph_snapshot():{ nodes: GraphNode[]; edges: GraphEdge[] } {
  const current = get_state();
  return { nodes: [...current.nodes.values()], edges: [...current.edges.values()] };
}

export function nearest_node(lat: number, lng: number): NearestNode | null {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw bad_request('invalid_coordinates', 'lat must be -90 to 90 and lng must be -180 to 180');
  }

  let best: NearestNode | null = null;
  for (const node of get_state().nodes.values()) {
    const distance_m = haversine_m(lat, lng, node.lat, node.lng);
    if (!best || distance_m < best.distance_m) best = { node, distance_m };
  }
  return best;
}
