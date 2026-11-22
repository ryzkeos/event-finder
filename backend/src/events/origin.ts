import { z } from 'zod';
import { db } from '../db/connection.js';
import { get_node, haversine_m, nearest_node } from '../graph/index.js';
import { bad_request, conflict, not_found } from '../utils/app_error.js';

export const origin_fields = {
  saved_place_id: z.coerce.number().int().positive().optional(),
  node_id: z.coerce.number().int().positive().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
};

export interface OriginFields {
  saved_place_id?: number;
  node_id?: number;
  lat?: number;
  lng?: number;
}

export type OriginInput =
  | { kind: 'saved_place'; id: number }
  | { kind: 'node'; id: number }
  | { kind: 'point'; lat: number; lng: number };

export interface ResolvedOrigin {
  source: OriginInput['kind'];
  node_id: number;
  lat: number;
  lng: number;
  snapped_distance_m: number;
}

export function pick_origin(fields: OriginFields): OriginInput | null {
  const has_point = fields.lat !== undefined || fields.lng !== undefined;
  if (has_point && (fields.lat === undefined || fields.lng === undefined)) {
    throw bad_request('invalid_origin', 'lat and lng must be given together');
  }

  const sources = [fields.saved_place_id !== undefined, fields.node_id !== undefined, has_point].filter(Boolean);
  if (sources.length > 1) {
    throw bad_request('invalid_origin', 'use only one of saved_place_id, node_id, or lat and lng');
  }

  if (fields.saved_place_id !== undefined) return { kind: 'saved_place', id: fields.saved_place_id };
  if (fields.node_id !== undefined) return { kind: 'node', id: fields.node_id };
  if (has_point) return { kind: 'point', lat: fields.lat as number, lng: fields.lng as number };
  return null;
}

export function require_origin(fields: OriginFields): OriginInput {
  const origin = pick_origin(fields);
  if (!origin) {
    throw bad_request('origin_required', 'give a start with saved_place_id, node_id, or lat and lng');
  }
  return origin;
}

function snap_point(lat: number, lng: number): ResolvedOrigin {
  const nearest = nearest_node(lat, lng);
  if (!nearest) throw conflict('graph_empty', 'the road network has no nodes yet');
  return {
    source: 'point',
    node_id: nearest.node.id,
    lat,
    lng,
    snapped_distance_m: Math.round(nearest.distance_m),
  };
}

export function resolve_origin(user_id: number, input: OriginInput): ResolvedOrigin {
  if (input.kind === 'point') return snap_point(input.lat, input.lng);

  if (input.kind === 'node') {
    const node = get_node(input.id);
    if (!node) throw not_found('node not found');
    return { source: 'node', node_id: node.id, lat: node.lat, lng: node.lng, snapped_distance_m: 0 };
  }

  const place = db
    .prepare('SELECT lat, lng, node_id FROM saved_place WHERE id = ? AND user_id = ?')
    .get(input.id, user_id) as { lat: number; lng: number; node_id: number | null } | undefined;
  if (!place) throw not_found('saved place not found');

  const node = place.node_id !== null ? get_node(place.node_id) : undefined;
  if (node) {
    return {
      source: 'saved_place',
      node_id: node.id,
      lat: place.lat,
      lng: place.lng,
      snapped_distance_m: Math.round(haversine_m(place.lat, place.lng, node.lat, node.lng)),
    };
  }
  return { ...snap_point(place.lat, place.lng), source: 'saved_place' };
}
