export type TravelMode = 'walk' | 'bike' | 'drive';
export type Role = 'admin' | 'user';
export type EventStatus = 'draft' | 'published' | 'cancelled';
export type Phase = 'upcoming' | 'ongoing' | 'ended' | 'cancelled';
export type NodeType = 'junction' | 'place' | 'venue';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatar?: string | null;
}

export interface Category {
  id: number;
  name: string;
  icon: string;
}

export interface MyRsvp {
  status: 'going' | 'waitlisted';
  waitlist_position: number | null;
  created_at: string;
}

export interface EventView {
  id: number;
  title: string;
  description: string;
  category: Category;
  node_id: number;
  venue_name: string;
  address: string;
  lat: number;
  lng: number;
  start_at: string;
  end_at: string;
  price: number;
  is_free: boolean;
  capacity: number | null;
  going_count: number;
  waitlist_count: number;
  spots_left: number | null;
  is_full: boolean;
  image_url: string | null;
  organizer_name: string;
  contact: string;
  website_url: string | null;
  status: EventStatus;
  phase: Phase;
  tags: string[];
  rating_avg: number | null;
  rating_count: number;
  is_favorite: boolean;
  my_rsvp: MyRsvp | null;
}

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
  category: Category;
  start_at: string;
  phase: Phase;
  is_free: boolean;
  price: number;
}

export interface Origin {
  source: 'saved_place' | 'node' | 'point';
  node_id: number;
  lat: number;
  lng: number;
  snapped_distance_m: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface EventListResponse extends Paged<EventListItem> {
  origin: Origin | null;
  sort: string;
}

export interface Review {
  id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
  is_mine: boolean;
}

export interface MyReview {
  id: number;
  rating: number;
  comment: string;
  is_hidden: boolean;
}

export interface EventDetail {
  event: EventView;
  reviews: Review[];
  my_review: MyReview | null;
  can_review: boolean;
}

export interface GraphNode {
  id: number;
  name: string;
  lat: number;
  lng: number;
  type: NodeType;
  region: string | null;
}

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
  geometry: [number, number][] | null;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface RouteStep {
  type: string;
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
  leave_at: string;
  is_late: boolean;
}

export interface LeaveBy {
  leave_at: string;
  route_time_s: number;
  buffer_s: number;
  is_late: boolean;
}

export interface RoutesResponse {
  event_id: number;
  mode: TravelMode;
  origin: Origin;
  depart_at: string;
  no_route: boolean;
  message: string | null;
  routes: Route[];
  leave_by: LeaveBy | null;
}

export interface SavedPlace {
  id: number;
  label: 'home' | 'school' | 'work' | 'custom';
  name: string;
  lat: number;
  lng: number;
  node_id: number | null;
}

export interface AppNotification {
  id: number;
  type: string;
  body: string;
  read: boolean;
  created_at: string;
  event_id: number | null;
}

export type MultiStopWarning =
  | { type: 'late_arrival'; event_id: number; arrival_at: string; start_at: string; late_by_s: number }
  | { type: 'overlap'; event_ids: [number, number] }
  | { type: 'unreachable'; event_id: number };

export interface TripResponse {
  origin: Origin;
  result: {
    mode: TravelMode;
    depart_at: string;
    traffic_multiplier: number;
    order: { event_id: number; node_id: number; travel_time_s: number; arrival_at: string; start_at: string; end_at: string }[];
    legs: Omit<Route, 'leave_at' | 'is_late'>[];
    total_time_s: number;
    total_distance_m: number;
    warnings: MultiStopWarning[];
    unreachable_event_ids: number[];
  };
  events: { id: number; title: string; venue_name: string; lat: number; lng: number; node_id: number; start_at: string; end_at: string }[];
}

export interface HistoryItem extends EventView {
  my_review: MyReview | null;
  can_review: boolean;
}

export interface Dashboard {
  events: { total: number; draft: number; published: number; cancelled: number; upcoming: number; ongoing: number; ended: number };
  per_category: { category_id: number; name: string; event_count: number }[];
  per_event: {
    event_id: number;
    title: string;
    status: EventStatus;
    start_at: string;
    capacity: number | null;
    going_count: number;
    waitlist_count: number;
    rating_avg: number | null;
    rating_count: number;
  }[];
  users: { total: number; admins: number };
  reviews: { total: number; hidden: number };
}

export interface AdminEventDetail {
  event: EventView;
  rsvps: { id: number; user_id: number; user_name: string; user_email: string; status: string; created_at: string }[];
  reviews: { id: number; user_id: number; user_name: string; rating: number; comment: string; is_hidden: boolean; created_at: string }[];
}

export interface AdminReview {
  id: number;
  event_id: number;
  event_title: string;
  user_id: number;
  user_name: string;
  rating: number;
  comment: string;
  is_hidden: boolean;
  created_at: string;
}

export interface TrafficRule {
  id: number;
  day_type: 'weekday' | 'weekend';
  start_hour: number;
  end_hour: number;
  multiplier: number;
}

export interface AdminCategory extends Category {
  event_count: number;
}

export interface AuditItem {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  action: string;
  target_type: string;
  target_id: number | null;
  created_at: string;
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
  isolated_nodes: { node_id: number; name: string; reason: 'no_edges' | 'all_edges_blocked' }[];
  unreachable_events: { event_id: number; title: string; node_id: number; reason: string }[];
  weight_issues: { edge_id: number; field: string; problem: 'missing' | 'negative' }[];
  warnings: { edge_id: number; kind: string; field?: string }[];
}

export interface BulkResult {
  action: string;
  results: { id: number; ok: boolean; error?: { code: string; message: string } }[];
  succeeded: number;
  failed: number;
}
