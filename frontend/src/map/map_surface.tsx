import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { EventPin, GraphData } from '../api/types';
import { Button } from '../components/ui/button';
import { SelectField } from '../components/ui/fields';
import { Icon } from '../components/ui/icon';
import { GraphCanvas, type GraphFocus, type GraphMarker, type GraphPin, type Inset } from './graph_canvas';
const MapView = lazy(() => import('./map_view').then((module) => ({ default: module.MapView })));

type SurfaceMode = 'map' | 'graph';
const MODE_KEY = 'event_finder_surface';

function read_mode(): SurfaceMode {
  try {
    return window.sessionStorage.getItem(MODE_KEY) === 'graph' ? 'graph' : 'map';
  } catch {
    return 'map';
  }
}

export interface RoutePath {
  node_ids: number[];
  edge_ids: number[];
}

export interface MapSurfaceProps {
  graph: GraphData;
  label: string;
  pins?: EventPin[];
  selected_event_id?: number | null;
  on_pin_select?: (event_id: number) => void;
  route?: RoutePath | null;
  alt_routes?: RoutePath[];
  origin?: GraphMarker | null;
  reach?: { node_id: number; time_s: number }[] | null;
  pin_marker?: GraphMarker | null;
  focus?: GraphFocus | null;
  inset?: Inset;
  overlay?: boolean;
  on_map_click?: (lat: number, lng: number) => void;
}

export function MapSurface(props: MapSurfaceProps) {
  const [mode, set_mode] = useState<SurfaceMode>(read_mode);
  const [tiles_failed, set_tiles_failed] = useState(!navigator.onLine);
  const [map_key, set_map_key] = useState(0);

  const choose = (next: SurfaceMode) => {
    set_mode(next);
    try {
      window.sessionStorage.setItem(MODE_KEY, next);
    } catch {
      return;
    }
  };

  const grouped = useMemo<GraphPin[]>(() => {
    const by_node = new Map<number, GraphPin>();
    for (const pin of props.pins ?? []) {
      const existing = by_node.get(pin.node_id);
      if (existing) existing.event_ids.push(pin.id);
      else by_node.set(pin.node_id, { node_id: pin.node_id, event_ids: [pin.id], category_id: pin.category.id, title: pin.title });
    }
    return [...by_node.values()];
  }, [props.pins]);

  const pin_positions = useMemo(() => {
    const positions = new Map<number, { lat: number; lng: number }>();
    for (const pin of props.pins ?? []) if (!positions.has(pin.node_id)) positions.set(pin.node_id, { lat: pin.lat, lng: pin.lng });
    return positions;
  }, [props.pins]);

  const route_edge_ids = useMemo(() => props.route?.edge_ids ?? [], [props.route]);
  const route_node_ids = useMemo(() => props.route?.node_ids ?? [], [props.route]);
  const alt_edges = useMemo(() => (props.alt_routes ?? []).map((route) => route.edge_ids), [props.alt_routes]);

  const regions = useMemo(() => [...new Set(props.graph.nodes.map((node) => node.region).filter((value): value is string => Boolean(value)))], [props.graph.nodes]);
  const [area, set_area] = useState<{ name: string; key: string; done?: boolean } | null>(null);
  const incoming_key = props.focus?.key;
  useEffect(() => {
    if (incoming_key !== undefined) set_area((current) => (current ? { ...current, done: true } : current));
  }, [incoming_key]);
  useEffect(() => {
    if (regions.length > 1 && !props.focus) set_area((current) => current ?? { name: regions[0], key: `area:${regions[0]}:0` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regions.join('|')]);
  const area_focus = useMemo<GraphFocus | null>(() => {
    if (!area || area.done || area.name === '') return null;
    return { key: area.key, node_ids: props.graph.nodes.filter((node) => node.region === area.name).map((node) => node.id) };
  }, [area, props.graph.nodes]);
  const focus = area_focus ?? props.focus;

  const on_failed = useCallback(() => set_tiles_failed(true), []);
  const show_graph = mode === 'graph' || tiles_failed;

  return (
    <div className="surface">
      {show_graph ? (
        <GraphCanvas
          graph={props.graph}
          label={`${props.label}, graph view`}
          pins={grouped}
          selected_event_id={props.selected_event_id}
          on_pin_select={props.on_pin_select}
          route_edge_ids={route_edge_ids}
          route_node_ids={route_node_ids}
          alt_route_edge_ids={alt_edges}
          origin={props.origin}
          reach={props.reach}
          pin_marker={props.pin_marker}
          focus={focus}
          inset={props.inset}
          on_canvas_click={props.on_map_click}
        />
      ) : (
        <Suspense fallback={null}>
        <MapView
          key={map_key}
          graph={props.graph}
          label={`${props.label}, map view`}
          pins={grouped}
          pin_positions={pin_positions}
          selected_event_id={props.selected_event_id}
          on_pin_select={props.on_pin_select}
          route_edge_ids={route_edge_ids}
          alt_route_edge_ids={alt_edges}
          origin={props.origin}
          pin_marker={props.pin_marker}
          focus={focus}
          inset={props.inset}
          overlay={props.overlay}
          on_canvas_click={props.on_map_click}
          on_tiles_failed={on_failed}
        />
        </Suspense>
      )}

      <div className="surface_tools">
      {regions.length > 1 ? (
        <SelectField label="Area" field_class="field_compact" value={area?.name ?? ''} onChange={(event) => set_area({ name: event.target.value, key: `area:${event.target.value}:${Date.now()}` })}>
          <option value="">All areas</option>
          {regions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      ) : null}
      <div className="surface_switch segmented" role="group" aria-label="Map style">
        <button type="button" aria-pressed={!show_graph} onClick={() => { set_tiles_failed(false); set_map_key((value) => value + 1); choose('map'); }}>
          <Icon name="map" /> Map
        </button>
        <button type="button" aria-pressed={show_graph} onClick={() => choose('graph')}>
          <Icon name="graph" /> Graph
        </button>
      </div>
      </div>

      {tiles_failed ? (
        <div className="surface_notice" role="status">
          <Icon name="info" />
          <span>Map tiles did not load, so you are seeing the graph view. Everything still works.</span>
          <Button small onClick={() => { set_tiles_failed(false); set_map_key((value) => value + 1); choose('map'); }}>
            Try map again
          </Button>
        </div>
      ) : null}
    </div>
  );
}
