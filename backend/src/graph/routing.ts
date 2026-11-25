import { MAX_ROUTE_ALTERNATIVES } from '../config.js';
import { bad_request, not_found } from '../utils/app_error.js';
import { get_state } from './graph_state.js';
import { MinHeap } from './min_heap.js';
import { traffic_multiplier_at } from './traffic.js';
import {
  TRAVEL_MODES,
  type Arc,
  type GraphNode,
  type ReachableNode,
  type Route,
  type RouteOptions,
  type RouteStep,
  type StepType,
  type TravelMode,
} from './types.js';
import { bearing_deg, haversine_m, is_valid_weight } from './weights.js';

interface SearchConfig {
  mode: TravelMode;
  multiplier: number;
  banned_arcs?: Set<number>;
  banned_nodes?: Set<number>;
  max_cost?: number;
}

interface SearchResult {
  dist: Map<number, number>;
  prev: Map<number, Arc>;
}

interface Path {
  node_ids: number[];
  arcs: Arc[];
  cost_s: number;
}

interface ResolvedOptions {
  mode: TravelMode;
  depart_at: Date;
  multiplier: number;
}

function resolve_options(options: RouteOptions): ResolvedOptions {
  if (!TRAVEL_MODES.includes(options.mode)) {
    throw bad_request('invalid_mode', 'mode must be walk, bike or drive');
  }
  if (!(options.depart_at instanceof Date) || Number.isNaN(options.depart_at.getTime())) {
    throw bad_request('invalid_depart_at', 'depart_at must be a valid date and time');
  }
  return {
    mode: options.mode,
    depart_at: options.depart_at,
    multiplier: traffic_multiplier_at(get_state().traffic_rules, options.depart_at),
  };
}

function require_node(node_id: number): GraphNode {
  const node = get_state().nodes.get(node_id);
  if (!node) throw not_found(`node ${node_id} not found`);
  return node;
}

function arc_cost(arc: Arc, mode: TravelMode, multiplier: number): number {
  if (arc.is_blocked || !is_valid_weight(arc.distance_m)) return Number.NaN;
  const time_s = arc.time_s[mode];
  if (!is_valid_weight(time_s)) return Number.NaN;
  return mode === 'drive' ? time_s * multiplier : time_s;
}

function run_search(start: number, goal: number | null, config: SearchConfig, use_heuristic: boolean): SearchResult {
  const state = get_state();
  const goal_node = goal !== null ? state.nodes.get(goal) : undefined;
  const per_meter =
    state.min_time_per_meter[config.mode] * (config.mode === 'drive' ? Math.min(1, config.multiplier) : 1);

  const heuristic = (node_id: number): number => {
    if (!use_heuristic || !goal_node) return 0;
    const node = state.nodes.get(node_id)!;
    return haversine_m(node.lat, node.lng, goal_node.lat, goal_node.lng) * per_meter;
  };

  const dist = new Map<number, number>([[start, 0]]);
  const prev = new Map<number, Arc>();
  const closed = new Set<number>();
  const heap = new MinHeap<number>();
  heap.push(start, heuristic(start));

  for (let entry = heap.pop(); entry; entry = heap.pop()) {
    const node_id = entry.item;
    if (closed.has(node_id)) continue;
    closed.add(node_id);

    const cost_so_far = dist.get(node_id)!;
    if (config.max_cost !== undefined && cost_so_far > config.max_cost) break;
    if (node_id === goal) break;

    for (const arc of state.adjacency.get(node_id) ?? []) {
      if (closed.has(arc.to)) continue;
      if (config.banned_arcs?.has(arc.arc_id) || config.banned_nodes?.has(arc.to)) continue;

      const cost = arc_cost(arc, config.mode, config.multiplier);
      if (Number.isNaN(cost)) continue;

      const next_cost = cost_so_far + cost;
      if (next_cost < (dist.get(arc.to) ?? Infinity)) {
        dist.set(arc.to, next_cost);
        prev.set(arc.to, arc);
        heap.push(arc.to, next_cost + heuristic(arc.to));
      }
    }
  }

  return { dist, prev };
}

function extract_path(result: SearchResult, start: number, goal: number): Path | null {
  if (start === goal) return { node_ids: [start], arcs: [], cost_s: 0 };

  const cost_s = result.dist.get(goal);
  if (cost_s === undefined) return null;

  const arcs: Arc[] = [];
  let current = goal;
  while (current !== start) {
    const arc = result.prev.get(current);
    if (!arc) return null;
    arcs.push(arc);
    current = arc.from;
  }
  arcs.reverse();

  return { node_ids: [start, ...arcs.map((arc) => arc.to)], arcs, cost_s };
}

function find_path(start: number, goal: number, config: SearchConfig): Path | null {
  return extract_path(run_search(start, goal, config, true), start, goal);
}

function turn_type(delta_deg: number): StepType {
  const delta = ((delta_deg + 540) % 360) - 180;
  const size = Math.abs(delta);
  const right = delta > 0;
  if (size < 20) return 'continue';
  if (size < 60) return right ? 'slight_right' : 'slight_left';
  if (size < 120) return right ? 'right' : 'left';
  if (size < 165) return right ? 'sharp_right' : 'sharp_left';
  return 'u_turn';
}

function instruction_for(type: StepType, road_name: string | null): string {
  const road = road_name ?? 'the road';
  switch (type) {
    case 'depart':
      return `Head out on ${road}`;
    case 'continue':
      return `Continue on ${road}`;
    case 'slight_right':
      return `Keep right onto ${road}`;
    case 'slight_left':
      return `Keep left onto ${road}`;
    case 'right':
      return `Turn right onto ${road}`;
    case 'left':
      return `Turn left onto ${road}`;
    case 'sharp_right':
      return `Make a sharp right onto ${road}`;
    case 'sharp_left':
      return `Make a sharp left onto ${road}`;
    case 'u_turn':
      return `Make a U-turn onto ${road}`;
    case 'arrive':
      return `Arrive at ${road}`;
  }
}

function build_steps(path: Path, mode: TravelMode, multiplier: number): RouteStep[] {
  const nodes = get_state().nodes;
  const groups: Arc[][] = [];

  for (const arc of path.arcs) {
    const group = groups[groups.length - 1];
    const last_arc = group?.[group.length - 1];
    if (group && last_arc && arc.road_name !== null && arc.road_name === last_arc.road_name) {
      group.push(arc);
    } else {
      groups.push([arc]);
    }
  }

  const bearing_of = (arc: Arc): number => {
    const a = nodes.get(arc.from)!;
    const b = nodes.get(arc.to)!;
    return bearing_deg(a.lat, a.lng, b.lat, b.lng);
  };

  const steps: RouteStep[] = [];
  let previous_bearing: number | null = null;

  for (const group of groups) {
    const first = group[0];
    const last = group[group.length - 1];
    const bearing = bearing_of(first);
    const type: StepType = previous_bearing === null ? 'depart' : turn_type(bearing - previous_bearing);

    steps.push({
      type,
      instruction: instruction_for(type, first.road_name),
      road_name: first.road_name,
      distance_m: Math.round(group.reduce((sum, arc) => sum + arc.distance_m, 0)),
      time_s: Math.round(group.reduce((sum, arc) => sum + arc_cost(arc, mode, multiplier), 0)),
      from_node_id: first.from,
      to_node_id: last.to,
      edge_ids: group.map((arc) => arc.edge_id),
    });
    previous_bearing = bearing_of(last);
  }

  const destination = nodes.get(path.node_ids[path.node_ids.length - 1])!;
  steps.push({
    type: 'arrive',
    instruction: instruction_for('arrive', destination.name),
    road_name: null,
    distance_m: 0,
    time_s: 0,
    from_node_id: destination.id,
    to_node_id: destination.id,
    edge_ids: [],
  });

  return steps;
}

function build_route(path: Path, options: ResolvedOptions): Route {
  return {
    mode: options.mode,
    depart_at: options.depart_at.toISOString(),
    traffic_multiplier: options.multiplier,
    node_ids: path.node_ids,
    edge_ids: path.arcs.map((arc) => arc.edge_id),
    total_distance_m: Math.round(path.arcs.reduce((sum, arc) => sum + arc.distance_m, 0)),
    total_time_s: Math.round(path.cost_s),
    steps: build_steps(path, options.mode, options.multiplier),
  };
}

function shortest_route(start_id: number, goal_id: number, options: RouteOptions, use_heuristic: boolean): Route | null {
  const resolved = resolve_options(options);
  require_node(start_id);
  require_node(goal_id);

  const config: SearchConfig = { mode: resolved.mode, multiplier: resolved.multiplier };
  const path = extract_path(run_search(start_id, goal_id, config, use_heuristic), start_id, goal_id);
  return path ? build_route(path, resolved) : null;
}

export function dijkstra(start_id: number, goal_id: number, options: RouteOptions): Route | null {
  return shortest_route(start_id, goal_id, options, false);
}

export function a_star(start_id: number, goal_id: number, options: RouteOptions): Route | null {
  return shortest_route(start_id, goal_id, options, true);
}

const path_key = (path: Path): string => path.arcs.map((arc) => arc.arc_id).join(',');

function shares_root(arcs: Arc[], root: Arc[]): boolean {
  return root.every((arc, index) => arcs[index]?.arc_id === arc.arc_id);
}

function yen_paths(start: number, goal: number, config: SearchConfig, k: number): Path[] {
  const first = find_path(start, goal, config);
  if (!first) return [];

  const accepted: Path[] = [first];
  const candidates: Path[] = [];
  const seen = new Set<string>([path_key(first)]);

  while (accepted.length < k) {
    const last = accepted[accepted.length - 1];

    for (let index = 0; index < last.arcs.length; index++) {
      const root_arcs = last.arcs.slice(0, index);
      const banned_arcs = new Set<number>();
      for (const path of accepted) {
        if (path.arcs.length > index && shares_root(path.arcs, root_arcs)) {
          banned_arcs.add(path.arcs[index].arc_id);
        }
      }
      const root_nodes = last.node_ids.slice(0, index);

      const spur = find_path(last.node_ids[index], goal, {
        ...config,
        banned_arcs,
        banned_nodes: new Set(root_nodes),
      });
      if (!spur) continue;

      const root_cost = root_arcs.reduce((sum, arc) => sum + arc_cost(arc, config.mode, config.multiplier), 0);
      const candidate: Path = {
        node_ids: [...root_nodes, ...spur.node_ids],
        arcs: [...root_arcs, ...spur.arcs],
        cost_s: root_cost + spur.cost_s,
      };

      const key = path_key(candidate);
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push(candidate);
    }

    if (candidates.length === 0) break;
    candidates.sort((a, b) => a.cost_s - b.cost_s);
    accepted.push(candidates.shift() as Path);
  }

  return accepted;
}

export function k_shortest_paths(
  start_id: number,
  goal_id: number,
  options: RouteOptions & { k?: number },
): Route[] {
  const resolved = resolve_options(options);
  require_node(start_id);
  require_node(goal_id);

  const requested = Number.isInteger(options.k) ? (options.k as number) : MAX_ROUTE_ALTERNATIVES;
  const k = Math.min(Math.max(requested, 1), MAX_ROUTE_ALTERNATIVES);

  const paths = yen_paths(start_id, goal_id, { mode: resolved.mode, multiplier: resolved.multiplier }, k);
  return paths.map((path, index) => ({ ...build_route(path, resolved), is_recommended: index === 0 }));
}

export function reachable_within(start_id: number, minutes: number, options: RouteOptions): ReachableNode[] {
  const resolved = resolve_options(options);
  require_node(start_id);
  if (!Number.isFinite(minutes) || minutes < 0) {
    throw bad_request('invalid_minutes', 'minutes must be a number of 0 or more');
  }

  const max_s = minutes * 60;
  const { dist } = run_search(
    start_id,
    null,
    { mode: resolved.mode, multiplier: resolved.multiplier, max_cost: max_s },
    false,
  );

  return [...dist.entries()]
    .filter(([, time_s]) => time_s <= max_s)
    .map(([node_id, time_s]) => ({ node_id, time_s: Math.round(time_s) }))
    .sort((a, b) => a.time_s - b.time_s || a.node_id - b.node_id);
}

export function travel_time_map(start_id: number, options: RouteOptions): Map<number, number> {
  const resolved = resolve_options(options);
  require_node(start_id);

  const { dist } = run_search(start_id, null, { mode: resolved.mode, multiplier: resolved.multiplier }, false);
  return new Map([...dist.entries()].map(([node_id, time_s]) => [node_id, Math.round(time_s)]));
}

export interface MultiStopEvent {
  event_id: number;
  node_id: number;
  start_at: Date;
  end_at: Date;
}

export interface MultiStopStop {
  event_id: number;
  node_id: number;
  travel_time_s: number;
  arrival_at: string;
  start_at: string;
  end_at: string;
}

export type MultiStopWarning =
  | { type: 'late_arrival'; event_id: number; arrival_at: string; start_at: string; late_by_s: number }
  | { type: 'overlap'; event_ids: [number, number] }
  | { type: 'unreachable'; event_id: number };

export interface MultiStopResult {
  mode: TravelMode;
  depart_at: string;
  traffic_multiplier: number;
  start_node_id: number;
  order: MultiStopStop[];
  legs: Route[];
  total_time_s: number;
  total_distance_m: number;
  warnings: MultiStopWarning[];
  unreachable_event_ids: number[];
}

export function multi_stop_order(
  start_node_id: number,
  events: MultiStopEvent[],
  options: RouteOptions,
): MultiStopResult {
  const resolved = resolve_options(options);
  require_node(start_node_id);
  if (events.length === 0) throw bad_request('no_events', 'at least one event is required');

  const event_ids = new Set<number>();
  for (const event of events) {
    require_node(event.node_id);
    if (event_ids.has(event.event_id)) throw bad_request('duplicate_event', 'each event can appear once');
    event_ids.add(event.event_id);
  }

  const config: SearchConfig = { mode: resolved.mode, multiplier: resolved.multiplier };
  const trees = new Map<number, SearchResult>();
  const tree_for = (node_id: number): SearchResult => {
    let tree = trees.get(node_id);
    if (!tree) {
      tree = run_search(node_id, null, config, false);
      trees.set(node_id, tree);
    }
    return tree;
  };

  tree_for(start_node_id);
  for (const event of events) tree_for(event.node_id);

  const earlier_first = (a: MultiStopEvent, b: MultiStopEvent) =>
    a.start_at.getTime() - b.start_at.getTime() || a.event_id - b.event_id;

  const remaining = [...events];
  const order: MultiStopStop[] = [];
  const legs: Route[] = [];
  const warnings: MultiStopWarning[] = [];
  let current = start_node_id;
  let elapsed_s = 0;
  let total_distance_m = 0;

  while (remaining.length > 0) {
    const tree = tree_for(current);

    let best_index = -1;
    let best_time = Infinity;
    remaining.forEach((event, index) => {
      const time_s = tree.dist.get(event.node_id) ?? Infinity;
      if (!Number.isFinite(time_s)) return;
      if (time_s < best_time || (time_s === best_time && earlier_first(event, remaining[best_index]) < 0)) {
        best_index = index;
        best_time = time_s;
      }
    });
    if (best_index < 0) break;

    const [next] = remaining.splice(best_index, 1);
    const path = extract_path(tree, current, next.node_id) as Path;
    elapsed_s += path.cost_s;
    total_distance_m += path.arcs.reduce((sum, arc) => sum + arc.distance_m, 0);

    const arrival = new Date(resolved.depart_at.getTime() + elapsed_s * 1000);
    order.push({
      event_id: next.event_id,
      node_id: next.node_id,
      travel_time_s: Math.round(path.cost_s),
      arrival_at: arrival.toISOString(),
      start_at: next.start_at.toISOString(),
      end_at: next.end_at.toISOString(),
    });
    legs.push(build_route(path, resolved));

    if (arrival.getTime() > next.start_at.getTime()) {
      warnings.push({
        type: 'late_arrival',
        event_id: next.event_id,
        arrival_at: arrival.toISOString(),
        start_at: next.start_at.toISOString(),
        late_by_s: Math.round((arrival.getTime() - next.start_at.getTime()) / 1000),
      });
    }
    current = next.node_id;
  }

  const unreachable_event_ids = remaining.map((event) => event.event_id);
  for (const event_id of unreachable_event_ids) warnings.push({ type: 'unreachable', event_id });

  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      if (a.start_at < b.end_at && b.start_at < a.end_at) {
        warnings.push({ type: 'overlap', event_ids: [a.event_id, b.event_id] });
      }
    }
  }

  return {
    mode: resolved.mode,
    depart_at: resolved.depart_at.toISOString(),
    traffic_multiplier: resolved.multiplier,
    start_node_id,
    order,
    legs,
    total_time_s: Math.round(elapsed_s),
    total_distance_m: Math.round(total_distance_m),
    warnings,
    unreachable_event_ids,
  };
}
