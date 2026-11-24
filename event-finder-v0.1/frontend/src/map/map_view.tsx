import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import type { GraphData } from '../api/types';
import type { GraphFocus, GraphMarker, GraphPin, Inset } from './graph_canvas';
import { line_color } from '../lib/category_color';

const TILE_URL = (import.meta.env.VITE_TILE_URL as string | undefined) ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ERROR_LIMIT = 4;
const TILE_TIMEOUT_MS = 8000;
const DEFAULT_CENTER: L.LatLngTuple = [14.5995, 120.9842];

interface MapViewProps {
  graph: GraphData;
  label: string;
  pins: GraphPin[];
  pin_positions: Map<number, { lat: number; lng: number }>;
  selected_event_id?: number | null;
  on_pin_select?: (event_id: number) => void;
  route_edge_ids?: number[];
  alt_route_edge_ids?: number[][];
  origin?: GraphMarker | null;
  pin_marker?: GraphMarker | null;
  focus?: GraphFocus | null;
  inset?: Inset;
  overlay?: boolean;
  on_canvas_click?: (lat: number, lng: number) => void;
  on_tiles_failed: () => void;
}

function pin_icon(color: string, selected: boolean, count: number): L.DivIcon {
  const badge = count > 1 ? `<span class="leaflet_pin_count">${count}</span>` : '';
  return L.divIcon({
    className: 'leaflet_pin_wrap',
    html: `<span class="leaflet_pin${selected ? ' leaflet_pin_selected' : ''}" style="--pin_color:${color}"></span>${badge}`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function origin_icon(): L.DivIcon {
  return L.divIcon({ className: 'leaflet_pin_wrap', html: '<span class="leaflet_origin"></span>', iconSize: [24, 24], iconAnchor: [12, 12] });
}

function drop_icon(): L.DivIcon {
  return L.divIcon({ className: 'leaflet_pin_wrap', html: '<span class="leaflet_drop"></span>', iconSize: [26, 34], iconAnchor: [13, 32] });
}

export function MapView(props: MapViewProps) {
  const element_ref = useRef<HTMLDivElement>(null);
  const map_ref = useRef<L.Map | null>(null);
  const cluster_ref = useRef<L.MarkerClusterGroup | null>(null);
  const route_ref = useRef<L.LayerGroup | null>(null);
  const extras_ref = useRef<L.LayerGroup | null>(null);
  const overlay_ref = useRef<L.LayerGroup | null>(null);
  const props_ref = useRef(props);
  props_ref.current = props;

  useEffect(() => {
    const element = element_ref.current;
    if (!element) return;
    const map = L.map(element, { zoomControl: false, attributionControl: true, center: DEFAULT_CENTER, zoom: 14, preferCanvas: true });
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoom in', zoomOutTitle: 'Zoom out' }).addTo(map);
    map_ref.current = map;

    let loaded = 0;
    let errors = 0;
    let failed = false;
    const fail = () => {
      if (failed) return;
      failed = true;
      props_ref.current.on_tiles_failed();
    };
    const tiles = L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
    tiles.on('tileload', () => {
      loaded += 1;
    });
    tiles.on('tileerror', () => {
      errors += 1;
      if (loaded === 0 && errors >= TILE_ERROR_LIMIT) fail();
    });
    tiles.addTo(map);
    const timer = window.setTimeout(() => {
      if (loaded === 0) fail();
    }, TILE_TIMEOUT_MS);

    cluster_ref.current = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 46,
      iconCreateFunction: (cluster) => L.divIcon({ className: 'leaflet_pin_wrap', html: `<span class="leaflet_cluster">${cluster.getChildCount()}</span>`, iconSize: [38, 38] }),
    }).addTo(map);
    route_ref.current = L.layerGroup().addTo(map);
    overlay_ref.current = L.layerGroup().addTo(map);
    extras_ref.current = L.layerGroup().addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => props_ref.current.on_canvas_click?.(event.latlng.lat, event.latlng.lng));
    element.setAttribute('role', 'application');
    element.setAttribute('aria-label', props_ref.current.label);

    const points = props_ref.current.graph.nodes.map((node) => [node.lat, node.lng] as L.LatLngTuple);
    if (points.length > 0) map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });

    return () => {
      window.clearTimeout(timer);
      map.remove();
      map_ref.current = null;
    };
  }, []);

  useEffect(() => {
    const cluster = cluster_ref.current;
    if (!cluster) return;
    cluster.clearLayers();
    for (const pin of props.pins) {
      const position = props.pin_positions.get(pin.node_id);
      if (!position) continue;
      const selected = props.selected_event_id != null && pin.event_ids.includes(props.selected_event_id);
      const marker = L.marker([position.lat, position.lng], {
        icon: pin_icon(line_color(pin.category_id), selected, pin.event_ids.length),
        title: pin.title,
        keyboard: true,
        alt: pin.title,
      });
      marker.on('click', () => props.on_pin_select?.(pin.event_ids[0]));
      cluster.addLayer(marker);
    }
  }, [props.pins, props.pin_positions, props.selected_event_id, props.on_pin_select]);

  useEffect(() => {
    const layer = route_ref.current;
    if (!layer) return;
    layer.clearLayers();
    const edges = new Map(props.graph.edges.map((edge) => [edge.id, edge]));
    const nodes = new Map(props.graph.nodes.map((node) => [node.id, node]));
    const shape = (edge_id: number): L.LatLngTuple[] => {
      const edge = edges.get(edge_id);
      if (!edge) return [];
      if (edge.geometry && edge.geometry.length >= 2) return edge.geometry as L.LatLngTuple[];
      const a = nodes.get(edge.from_node_id);
      const b = nodes.get(edge.to_node_id);
      return a && b ? [[a.lat, a.lng], [b.lat, b.lng]] : [];
    };
    for (const ids of props.alt_route_edge_ids ?? []) {
      for (const id of ids) L.polyline(shape(id), { color: '#7a8cff', weight: 4, opacity: 0.55, dashArray: '2 8' }).addTo(layer);
    }
    const main = props.route_edge_ids ?? [];
    for (const id of main) L.polyline(shape(id), { color: '#0b0b10', weight: 10, opacity: 0.8, lineCap: 'round' }).addTo(layer);
    for (const id of main) L.polyline(shape(id), { color: '#7a8cff', weight: 6, lineCap: 'round' }).addTo(layer);
  }, [props.route_edge_ids, props.alt_route_edge_ids, props.graph]);

  useEffect(() => {
    const layer = overlay_ref.current;
    if (!layer) return;
    layer.clearLayers();
    if (!props.overlay) return;
    const by_id = new Map(props.graph.nodes.map((node) => [node.id, node]));
    for (const edge of props.graph.edges) {
      const a = by_id.get(edge.from_node_id);
      const b = by_id.get(edge.to_node_id);
      if (!a || !b) continue;
      L.polyline(edge.geometry && edge.geometry.length >= 2 ? (edge.geometry as L.LatLngTuple[]) : [[a.lat, a.lng], [b.lat, b.lng]], { color: edge.is_blocked ? '#ff6b61' : '#9aa8ff', weight: 3, opacity: 0.7, dashArray: edge.is_blocked ? '2 6' : undefined, interactive: false }).addTo(layer);
    }
    for (const node of props.graph.nodes) {
      L.circleMarker([node.lat, node.lng], { radius: node.type === 'junction' ? 3 : 5, color: '#9aa8ff', weight: 2, fillColor: '#060608', fillOpacity: 1, interactive: false }).addTo(layer);
    }
  }, [props.overlay, props.graph]);

  useEffect(() => {
    const layer = extras_ref.current;
    if (!layer) return;
    layer.clearLayers();
    if (props.origin) L.marker([props.origin.lat, props.origin.lng], { icon: origin_icon(), title: props.origin.label, interactive: false }).addTo(layer);
    if (props.pin_marker) L.marker([props.pin_marker.lat, props.pin_marker.lng], { icon: drop_icon(), title: props.pin_marker.label, interactive: false }).addTo(layer);
  }, [props.origin, props.pin_marker]);

  const focus_key = props.focus?.key;
  useEffect(() => {
    const map = map_ref.current;
    const focus = props.focus;
    if (!map || !focus) return;
    const points = focus.node_ids
      .map((id) => props.graph.nodes.find((node) => node.id === id))
      .filter((node): node is NonNullable<typeof node> => Boolean(node))
      .map((node) => [node.lat, node.lng] as L.LatLngTuple);
    if (points.length === 0) return;
    const inset = props.inset ?? { right: 0, bottom: 0 };
    map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [60, 60], paddingBottomRight: [60 + inset.right, 60 + inset.bottom], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus_key]);

  return <div ref={element_ref} className="map_view" />;
}
