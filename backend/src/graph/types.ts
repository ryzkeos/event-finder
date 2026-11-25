export const TRAVEL_MODES = ['walk', 'bike', 'drive'] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const NODE_TYPES = ['junction', 'place', 'venue'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export type DayType = 'weekday' | 'weekend';

export interface GraphNode {
  id: number;
  name: string;
  lat: number;
  lng: number;
  type: NodeType;
  region: string | null;
}

export type LatLng = [number, number];

export interface GraphEdge {
  id: number;
  from_node_id: number;
  to_node_id: number;
  distance_m: number | null;
  walk_time_s: number | null;
  bike_time_s: number | null;
  drive_time_s: number | null;
  is_one_way: boolean;
  is_blocked: boolean;
  road_name: string | null;
  geometry: LatLng[] | null;
}

export interface TrafficRule {
  id: number;
  day_type: DayType;
  start_hour: number;
  end_hour: number;
  multiplier: number;
}

export interface Arc {
  arc_id: number;
  edge_id: number;
  from: number;
  to: number;
  distance_m: number;
  time_s: Record<TravelMode, number>;
  is_blocked: boolean;
  road_name: string | null;
}

export interface GraphState {
  nodes: Map<number, GraphNode>;
  edges: Map<number, GraphEdge>;
  adjacency: Map<number, Arc[]>;
  traffic_rules: TrafficRule[];
  min_time_per_meter: Record<TravelMode, number>;
}

export interface RouteOptions {
  mode: TravelMode;
  depart_at: Date;
}

export type StepType =
  | 'depart'
  | 'continue'
  | 'slight_right'
  | 'right'
  | 'sharp_right'
  | 'slight_left'
  | 'left'
  | 'sharp_left'
  | 'u_turn'
  | 'arrive';

export interface RouteStep {
  type: StepType;
  instruction: string;
  road_name: string | null;
  distance_m: number;
  time_s: number;
  from_node_id: number;
  to_node_id: number;
  edge_ids: number[];
}

export interface Route {
  mode: TravelMode;
  depart_at: string;
  traffic_multiplier: number;
  node_ids: number[];
  edge_ids: number[];
  total_distance_m: number;
  total_time_s: number;
  steps: RouteStep[];
  is_recommended?: boolean;
}

export interface ReachableNode {
  node_id: number;
  time_s: number;
}

export interface NearestNode {
  node: GraphNode;
  distance_m: number;
}
