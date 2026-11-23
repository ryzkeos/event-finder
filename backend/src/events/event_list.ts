import { db } from '../db/connection.js';
import { haversine_m, reachable_within, travel_time_map } from '../graph/index.js';
import { bad_request } from '../utils/app_error.js';
import { build_event_filters, type EventListQuery, type SortOption } from './event_filters.js';
import { EVENT_SELECT, hydrate_events, type EventRow, type EventView } from './event_queries.js';
import { pick_origin, resolve_origin, type ResolvedOrigin } from './origin.js';
import { display_phase } from './phase.js';

export interface EventListItem extends EventView {
  distance_m: number | null;
  route_time_s: number | null;
}

export interface EventPin {
  id: number;
  node_id: number;
  title: string;
  lat: number;
  lng: number;
  category: { id: number; name: string; icon: string };
  start_at: string;
  phase: EventView['phase'];
  is_free: boolean;
  price: number;
}

export interface EventListResult {
  items: EventListItem[];
  total: number;
  page: number;
  page_size: number;
  origin: ResolvedOrigin | null;
  sort: SortOption;
}

interface Ranked {
  row: EventRow;
  distance_m: number | null;
  route_time_s: number | null;
}

const MAP_PIN_LIMIT = 500;

function rank_events(query: EventListQuery, user_id: number, now: Date): { ranked: Ranked[]; origin: ResolvedOrigin | null; sort: SortOption } {
  const origin_input = pick_origin(query);
  const origin = origin_input ? resolve_origin(user_id, origin_input) : null;

  const needs_origin =
    query.radius_m !== undefined ||
    query.max_minutes !== undefined ||
    query.by_route === true ||
    query.sort === 'nearest' ||
    query.sort === 'shortest_route_time';
  if (needs_origin && !origin) {
    throw bad_request('origin_required', 'give a start with saved_place_id, node_id, or lat and lng');
  }

  const sort: SortOption = query.sort ?? (query.by_route ? 'shortest_route_time' : 'soonest');
  const filters = build_event_filters(query, now);
  const rows = db.prepare(`${EVENT_SELECT} WHERE ${filters.where}`).all(...(filters.params as never[])) as EventRow[];

  let times: Map<number, number> | null = null;
  const wants_times = origin !== null && (query.by_route === true || query.max_minutes !== undefined || sort === 'shortest_route_time');
  if (origin && wants_times) {
    const options = { mode: query.mode, depart_at: query.depart_at ?? now };
    times =
      query.max_minutes !== undefined
        ? new Map(reachable_within(origin.node_id, query.max_minutes, options).map((hit) => [hit.node_id, hit.time_s]))
        : travel_time_map(origin.node_id, options);
  }

  let ranked: Ranked[] = rows.map((row) => ({
    row,
    distance_m: origin ? Math.round(haversine_m(origin.lat, origin.lng, row.lat, row.lng)) : null,
    route_time_s: times ? (times.get(row.node_id) ?? null) : null,
  }));

  if (query.radius_m !== undefined) ranked = ranked.filter((item) => (item.distance_m as number) <= (query.radius_m as number));
  if (query.max_minutes !== undefined) ranked = ranked.filter((item) => item.route_time_s !== null);

  const by_start = (a: Ranked, b: Ranked) => a.row.start_at.localeCompare(b.row.start_at) || a.row.id - b.row.id;
  const nulls_last = (a: number | null, b: number | null) => (a ?? Infinity) - (b ?? Infinity);

  ranked.sort((a, b) => {
    switch (sort) {
      case 'nearest':
        return nulls_last(a.distance_m, b.distance_m) || by_start(a, b);
      case 'shortest_route_time':
        return nulls_last(a.route_time_s, b.route_time_s) || nulls_last(a.distance_m, b.distance_m) || by_start(a, b);
      case 'highest_rated':
        return (b.row.rating_avg ?? -1) - (a.row.rating_avg ?? -1) || b.row.rating_count - a.row.rating_count || by_start(a, b);
      default:
        return by_start(a, b);
    }
  });

  return { ranked, origin, sort };
}

export function list_events(query: EventListQuery, user_id: number, now: Date = new Date()): EventListResult {
  const { ranked, origin, sort } = rank_events(query, user_id, now);

  const start = (query.page - 1) * query.page_size;
  const page_items = ranked.slice(start, start + query.page_size);
  const views = hydrate_events(
    page_items.map((item) => item.row),
    user_id,
    now,
  );

  const items: EventListItem[] = views.map((view, index) => ({
    ...view,
    distance_m: page_items[index].distance_m,
    route_time_s: page_items[index].route_time_s,
  }));

  return { items, total: ranked.length, page: query.page, page_size: query.page_size, origin, sort };
}

export function list_event_pins(query: EventListQuery, user_id: number, now: Date = new Date()): { pins: EventPin[]; total: number } {
  const { ranked } = rank_events(query, user_id, now);
  const limited = ranked.slice(0, MAP_PIN_LIMIT);

  const pins: EventPin[] = limited.map(({ row }) => ({
    id: row.id,
    node_id: row.node_id,
    title: row.title,
    lat: row.lat,
    lng: row.lng,
    category: { id: row.category_id, name: row.category_name, icon: row.category_icon },
    start_at: row.start_at,
    phase: display_phase(row.status, row.start_at, row.end_at, now),
    is_free: row.is_free === 1,
    price: row.price,
  }));
  return { pins, total: ranked.length };
}
