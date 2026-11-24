import { bad_request, conflict, not_found } from '../utils/app_error.js';
import {
  edge_input_schema,
  edge_patch_schema,
  node_input_schema,
  node_patch_schema,
  type EdgeInput,
  type EdgePatch,
  type NodeInput,
  type NodePatch,
} from './schemas.js';
import { get_db, get_state, nearest_node, rebuild_graph } from './graph_state.js';
import type { GraphEdge, GraphNode } from './types.js';
import { haversine_m, round_distance, times_from_distance } from './weights.js';

export function add_node(input: NodeInput): GraphNode {
  const data = node_input_schema.parse(input);
  const region = nearest_node(data.lat, data.lng)?.node.region ?? null;
  const result = get_db()
    .prepare('INSERT INTO node (name, lat, lng, type, region) VALUES (?, ?, ?, ?, ?)')
    .run(data.name, data.lat, data.lng, data.type, region);
  rebuild_graph();
  return get_state().nodes.get(Number(result.lastInsertRowid))!;
}

export function update_node(node_id: number, patch: NodePatch): GraphNode {
  const data = node_patch_schema.parse(patch);
  const existing = get_state().nodes.get(node_id);
  if (!existing) throw not_found('node not found');

  const next = { ...existing, ...data };
  const database = get_db();
  database.transaction(() => {
    database.prepare('UPDATE node SET name = ?, lat = ?, lng = ?, type = ? WHERE id = ?').run(next.name, next.lat, next.lng, next.type, node_id);
    if (next.lat !== existing.lat || next.lng !== existing.lng) {
      database.prepare('UPDATE edge SET geometry = NULL WHERE from_node_id = ? OR to_node_id = ?').run(node_id, node_id);
    }
  })();
  rebuild_graph();
  return get_state().nodes.get(node_id)!;
}

export function remove_node(node_id: number): void {
  const database = get_db();
  if (!get_state().nodes.has(node_id)) throw not_found('node not found');

  const { count } = database
    .prepare('SELECT COUNT(*) AS count FROM event WHERE node_id = ?')
    .get(node_id) as { count: number };
  if (count > 0) {
    throw conflict('node_in_use', 'node is used by events and cannot be removed', { event_count: count });
  }

  database.transaction(() => {
    database.prepare('DELETE FROM node WHERE id = ?').run(node_id);
  })();
  rebuild_graph();

  const orphaned = database
    .prepare('SELECT id, lat, lng FROM saved_place WHERE node_id IS NULL')
    .all() as { id: number; lat: number; lng: number }[];
  const update_place = database.prepare('UPDATE saved_place SET node_id = ? WHERE id = ?');
  for (const place of orphaned) {
    const nearest = nearest_node(place.lat, place.lng);
    if (nearest) update_place.run(nearest.node.id, place.id);
  }
}

export function add_edge(input: EdgeInput): GraphEdge {
  const data = edge_input_schema.parse(input);
  const nodes = get_state().nodes;
  const from = nodes.get(data.from_node_id);
  const to = nodes.get(data.to_node_id);

  if (!from || !to) throw not_found('node not found');
  if (from.id === to.id) throw bad_request('self_loop', 'an edge needs two different nodes');

  const distance_m = data.distance_m ?? round_distance(haversine_m(from.lat, from.lng, to.lat, to.lng));
  const defaults = times_from_distance(distance_m);

  const result = get_db()
    .prepare(
      `INSERT INTO edge (from_node_id, to_node_id, distance_m, walk_time_s, bike_time_s, drive_time_s,
                         is_one_way, is_blocked, road_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      from.id,
      to.id,
      distance_m,
      data.walk_time_s ?? defaults.walk_time_s,
      data.bike_time_s ?? defaults.bike_time_s,
      data.drive_time_s ?? defaults.drive_time_s,
      data.is_one_way ? 1 : 0,
      data.is_blocked ? 1 : 0,
      data.road_name ?? null,
    );
  rebuild_graph();
  return get_state().edges.get(Number(result.lastInsertRowid))!;
}

export function update_edge(edge_id: number, patch: EdgePatch): GraphEdge {
  const data = edge_patch_schema.parse(patch);
  const existing = get_state().edges.get(edge_id);
  if (!existing) throw not_found('edge not found');

  const recomputed = data.distance_m !== undefined ? times_from_distance(data.distance_m) : null;

  get_db()
    .prepare(
      `UPDATE edge SET distance_m = ?, walk_time_s = ?, bike_time_s = ?, drive_time_s = ?,
                       is_one_way = ?, is_blocked = ?, road_name = ?
       WHERE id = ?`,
    )
    .run(
      data.distance_m ?? existing.distance_m,
      data.walk_time_s ?? recomputed?.walk_time_s ?? existing.walk_time_s,
      data.bike_time_s ?? recomputed?.bike_time_s ?? existing.bike_time_s,
      data.drive_time_s ?? recomputed?.drive_time_s ?? existing.drive_time_s,
      (data.is_one_way ?? existing.is_one_way) ? 1 : 0,
      (data.is_blocked ?? existing.is_blocked) ? 1 : 0,
      data.road_name !== undefined ? data.road_name : existing.road_name,
      edge_id,
    );
  rebuild_graph();
  return get_state().edges.get(edge_id)!;
}

export function remove_edge(edge_id: number): void {
  if (!get_state().edges.has(edge_id)) throw not_found('edge not found');
  get_db().prepare('DELETE FROM edge WHERE id = ?').run(edge_id);
  rebuild_graph();
}
