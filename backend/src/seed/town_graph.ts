import type { NodeType } from '../graph/types.js';
import { haversine_m, round_distance } from '../graph/weights.js';

export interface SeedNode {
  key: string;
  name: string;
  lat: number;
  lng: number;
  type: NodeType;
}

export interface SeedEdge {
  from_key: string;
  to_key: string;
  road_name: string;
  distance_m: number;
  is_one_way: boolean;
  is_blocked: boolean;
}

const CENTER_LAT = 14.7;
const CENTER_LNG = 120.98;
const COLUMN_LETTERS = 'ABCDEFGH';
const ROW_COUNT = 5;

const ROW_ROADS = ['Main Street', 'Oak Avenue', 'Mill Road', 'Park Avenue', 'Harbor Street'];
const COLUMN_ROADS = [
  'Elm Street',
  'Maple Street',
  'Cedar Street',
  'Pine Street',
  'Birch Street',
  'Willow Street',
  'Aspen Street',
  'Spruce Street',
];

export const NAMED_NODES: Record<string, { name: string; type: NodeType }> = {
  A1: { name: 'North Gate', type: 'place' },
  B2: { name: 'Town Plaza', type: 'venue' },
  D2: { name: 'Civic Center', type: 'venue' },
  F2: { name: 'Riverside Park', type: 'venue' },
  H2: { name: 'Science Museum', type: 'venue' },
  A3: { name: 'Old Mill Hall', type: 'venue' },
  C3: { name: 'Central Market', type: 'place' },
  E3: { name: 'Town Library', type: 'venue' },
  G3: { name: 'Harbor Arena', type: 'venue' },
  B4: { name: 'Greenfield Stadium', type: 'venue' },
  D4: { name: 'Art Gallery Row', type: 'venue' },
  F4: { name: 'Community Hall', type: 'venue' },
  H4: { name: 'Lakeside Cafe', type: 'place' },
  C5: { name: 'Bus Terminal', type: 'place' },
  E5: { name: 'Train Station', type: 'place' },
  G5: { name: 'South Mall', type: 'place' },
};

const ONE_WAY_DIRECTED = ['C2>D2', 'D2>E2', 'F2>F3', 'F3>F4', 'F4>E4'];
const BLOCKED_PAIRS = ['D3-D4'];
const DIAGONALS: [string, string, string][] = [
  ['B2', 'C3', 'Shortcut Lane'],
  ['E3', 'F4', 'Ridge Path'],
  ['D4', 'E5', 'Station Link'],
];

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const node_key = (column: number, row: number) => `${COLUMN_LETTERS[column]}${row + 1}`;

export function build_town_graph(): { nodes: SeedNode[]; edges: SeedEdge[] } {
  const random = mulberry32(20261122);
  const nodes: SeedNode[] = [];

  for (let row = 0; row < ROW_COUNT; row++) {
    for (let column = 0; column < COLUMN_LETTERS.length; column++) {
      const key = node_key(column, row);
      const named = NAMED_NODES[key];
      nodes.push({
        key,
        name: named?.name ?? `Junction ${key}`,
        type: named?.type ?? 'junction',
        lat: Number((CENTER_LAT + (2 - row) * 0.0034 + (random() - 0.5) * 0.001).toFixed(6)),
        lng: Number((CENTER_LNG + (column - 3.5) * 0.0038 + (random() - 0.5) * 0.001).toFixed(6)),
      });
    }
  }

  const by_key = new Map(nodes.map((node) => [node.key, node]));

  const make_edge = (a: string, b: string, road_name: string): SeedEdge => {
    const from = by_key.get(a)!;
    const to = by_key.get(b)!;
    const forward = ONE_WAY_DIRECTED.includes(`${a}>${b}`);
    const backward = ONE_WAY_DIRECTED.includes(`${b}>${a}`);
    const distance_m = round_distance(haversine_m(from.lat, from.lng, to.lat, to.lng) * (1 + random() * 0.2));

    return {
      from_key: backward ? b : a,
      to_key: backward ? a : b,
      road_name,
      distance_m,
      is_one_way: forward || backward,
      is_blocked: BLOCKED_PAIRS.includes(`${a}-${b}`),
    };
  };

  const edges: SeedEdge[] = [];
  for (let row = 0; row < ROW_COUNT; row++) {
    for (let column = 0; column < COLUMN_LETTERS.length - 1; column++) {
      edges.push(make_edge(node_key(column, row), node_key(column + 1, row), ROW_ROADS[row]));
    }
  }
  for (let column = 0; column < COLUMN_LETTERS.length; column++) {
    for (let row = 0; row < ROW_COUNT - 1; row++) {
      edges.push(make_edge(node_key(column, row), node_key(column, row + 1), COLUMN_ROADS[column]));
    }
  }
  for (const [a, b, road_name] of DIAGONALS) edges.push(make_edge(a, b, road_name));

  return { nodes, edges };
}
