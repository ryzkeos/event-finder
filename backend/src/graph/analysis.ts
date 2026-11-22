import { get_db, get_state } from './graph_state.js';
import { haversine_m } from './weights.js';

export function connected_components(options: { include_blocked?: boolean } = {}): number[][] {
  const state = get_state();
  const parent = new Map<number, number>();
  for (const id of state.nodes.keys()) parent.set(id, id);

  const find = (id: number): number => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let current = id;
    while (parent.get(current) !== root) {
      const next = parent.get(current)!;
      parent.set(current, root);
      current = next;
    }
    return root;
  };

  for (const edge of state.edges.values()) {
    if (edge.is_blocked && !options.include_blocked) continue;
    const a = find(edge.from_node_id);
    const b = find(edge.to_node_id);
    if (a !== b) parent.set(Math.max(a, b), Math.min(a, b));
  }

  const groups = new Map<number, number[]>();
  for (const id of state.nodes.keys()) {
    const root = find(id);
    const group = groups.get(root);
    if (group) group.push(id);
    else groups.set(root, [id]);
  }

  return [...groups.values()]
    .map((group) => group.sort((a, b) => a - b))
    .sort((a, b) => b.length - a.length || a[0] - b[0]);
}

const WEIGHT_FIELDS = ['distance_m', 'walk_time_s', 'bike_time_s', 'drive_time_s'] as const;
type WeightField = (typeof WEIGHT_FIELDS)[number];

export interface IsolatedNode {
  node_id: number;
  name: string;
  reason: 'no_edges' | 'all_edges_blocked';
}

export interface UnreachableEvent {
  event_id: number;
  title: string;
  node_id: number;
  reason: 'missing_node' | 'isolated' | 'disconnected';
}

export interface WeightIssue {
  edge_id: number;
  field: WeightField;
  problem: 'missing' | 'negative';
}

export interface GraphWarning {
  edge_id: number;
  kind: 'zero_weight' | 'distance_below_straight_line';
  field?: WeightField;
}

export interface VerifyResult {
  ok: boolean;
  stats: {
    node_count: number;
    edge_count: number;
    blocked_edge_count: number;
    one_way_edge_count: number;
    component_count: number;
    largest_component_size: number;
  };
  isolated_nodes: IsolatedNode[];
  unreachable_events: UnreachableEvent[];
  weight_issues: WeightIssue[];
  warnings: GraphWarning[];
}

export function verify_graph(): VerifyResult {
  const state = get_state();

  const total_edges = new Map<number, number>();
  const open_edges = new Map<number, number>();
  const count = (map: Map<number, number>, id: number) => map.set(id, (map.get(id) ?? 0) + 1);

  let blocked_edge_count = 0;
  let one_way_edge_count = 0;
  const weight_issues: WeightIssue[] = [];
  const warnings: GraphWarning[] = [];

  for (const edge of state.edges.values()) {
    count(total_edges, edge.from_node_id);
    count(total_edges, edge.to_node_id);
    if (edge.is_blocked) {
      blocked_edge_count++;
    } else {
      count(open_edges, edge.from_node_id);
      count(open_edges, edge.to_node_id);
    }
    if (edge.is_one_way) one_way_edge_count++;

    for (const field of WEIGHT_FIELDS) {
      const value = edge[field];
      if (value === null || !Number.isFinite(value)) {
        weight_issues.push({ edge_id: edge.id, field, problem: 'missing' });
      } else if (value < 0) {
        weight_issues.push({ edge_id: edge.id, field, problem: 'negative' });
      } else if (value === 0) {
        warnings.push({ edge_id: edge.id, kind: 'zero_weight', field });
      }
    }

    const from = state.nodes.get(edge.from_node_id)!;
    const to = state.nodes.get(edge.to_node_id)!;
    if (
      edge.distance_m !== null &&
      Number.isFinite(edge.distance_m) &&
      edge.distance_m < haversine_m(from.lat, from.lng, to.lat, to.lng) - 1
    ) {
      warnings.push({ edge_id: edge.id, kind: 'distance_below_straight_line' });
    }
  }

  const isolated_nodes: IsolatedNode[] = [];
  const isolated_ids = new Set<number>();
  for (const node of state.nodes.values()) {
    if ((open_edges.get(node.id) ?? 0) > 0) continue;
    isolated_ids.add(node.id);
    isolated_nodes.push({
      node_id: node.id,
      name: node.name,
      reason: (total_edges.get(node.id) ?? 0) === 0 ? 'no_edges' : 'all_edges_blocked',
    });
  }

  const components = connected_components();
  const main_component = new Set(components[0] ?? []);

  const event_rows = get_db()
    .prepare(
      `SELECT id, title, node_id FROM event
       WHERE deleted_at IS NULL AND status <> 'cancelled'
       ORDER BY id`,
    )
    .all() as { id: number; title: string; node_id: number }[];

  const unreachable_events: UnreachableEvent[] = [];
  for (const row of event_rows) {
    let reason: UnreachableEvent['reason'] | null = null;
    if (!state.nodes.has(row.node_id)) reason = 'missing_node';
    else if (isolated_ids.has(row.node_id)) reason = 'isolated';
    else if (!main_component.has(row.node_id)) reason = 'disconnected';

    if (reason) {
      unreachable_events.push({ event_id: row.id, title: row.title, node_id: row.node_id, reason });
    }
  }

  return {
    ok: isolated_nodes.length === 0 && unreachable_events.length === 0 && weight_issues.length === 0,
    stats: {
      node_count: state.nodes.size,
      edge_count: state.edges.size,
      blocked_edge_count,
      one_way_edge_count,
      component_count: components.length,
      largest_component_size: components[0]?.length ?? 0,
    },
    isolated_nodes,
    unreachable_events,
    weight_issues,
    warnings,
  };
}
