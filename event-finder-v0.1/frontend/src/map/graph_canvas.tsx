import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GraphData, GraphEdge, GraphNode } from '../api/types';
import { IconButton } from '../components/ui/button';
import { line_color } from '../lib/category_color';

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LNG = 111320;

export interface GraphPin {
  node_id: number;
  event_ids: number[];
  category_id: number;
  title: string;
}

export interface GraphMarker {
  lat: number;
  lng: number;
  label: string;
}

export interface GraphFocus {
  key: string | number;
  node_ids: number[];
}

export type EditTool = 'select' | 'add_node' | 'add_edge';

interface GraphCanvasProps {
  graph: GraphData;
  label: string;
  pins?: GraphPin[];
  selected_event_id?: number | null;
  on_pin_select?: (event_id: number) => void;
  route_edge_ids?: number[];
  route_node_ids?: number[];
  alt_route_edge_ids?: number[][];
  origin?: GraphMarker | null;
  origin_node_id?: number | null;
  reach?: { node_id: number; time_s: number }[] | null;
  pin_marker?: GraphMarker | null;
  focus?: GraphFocus | null;
  inset?: Inset;
  edit?: {
    tool: EditTool;
    selected_node_id: number | null;
    selected_edge_id: number | null;
    pending_from: number | null;
    on_node: (id: number) => void;
    on_edge: (id: number) => void;
    on_canvas: (lat: number, lng: number) => void;
  };
  on_canvas_click?: (lat: number, lng: number) => void;
  show_legend?: boolean;
}

interface View {
  cx: number;
  cy: number;
  mpp: number;
}

function project(lat: number, lng: number, lat0: number, lng0: number): { x: number; y: number } {
  return { x: (lng - lng0) * M_PER_DEG_LNG * Math.cos((lat0 * Math.PI) / 180), y: -(lat - lat0) * M_PER_DEG_LAT };
}

function unproject(x: number, y: number, lat0: number, lng0: number): { lat: number; lng: number } {
  return { lat: lat0 - y / M_PER_DEG_LAT, lng: lng0 + x / (M_PER_DEG_LNG * Math.cos((lat0 * Math.PI) / 180)) };
}

export interface Inset {
  right: number;
  bottom: number;
}

function fit_view(points: { x: number; y: number }[], full_width: number, full_height: number, inset: Inset = { right: 0, bottom: 0 }): View {
  const width = Math.max(full_width - inset.right, 120);
  const height = Math.max(full_height - inset.bottom, 120);
  if (points.length === 0 || full_width === 0 || full_height === 0) return { cx: 0, cy: 0, mpp: 1 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const min_x = Math.min(...xs);
  const max_x = Math.max(...xs);
  const min_y = Math.min(...ys);
  const max_y = Math.max(...ys);
  const pad = Math.max(70, Math.max(max_x - min_x, max_y - min_y) * 0.1);
  const mpp = Math.max((max_x - min_x + pad * 2) / width, (max_y - min_y + pad * 2) / height, 0.2);
  return { cx: (min_x + max_x) / 2 + (inset.right / 2) * mpp, cy: (min_y + max_y) / 2 + (inset.bottom / 2) * mpp, mpp };
}

export function GraphCanvas(props: GraphCanvasProps) {
  const { graph, label, pins = [], route_edge_ids = [], route_node_ids = [], alt_route_edge_ids = [], edit, show_legend = true } = props;
  const wrapper_ref = useRef<HTMLDivElement>(null);
  const svg_ref = useRef<SVGSVGElement>(null);
  const [size, set_size] = useState({ width: 0, height: 0 });
  const [view, set_view] = useState<View>({ cx: 0, cy: 0, mpp: 1 });
  const [ghost, set_ghost] = useState<{ x: number; y: number } | null>(null);
  const view_ref = useRef(view);
  view_ref.current = view;
  const size_ref = useRef(size);
  size_ref.current = size;
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; mpp: number } | null>(null);
  const fitted_for = useRef<string>('');

  const origin_point = useMemo(() => {
    if (graph.nodes.length === 0) return { lat0: 0, lng0: 0 };
    const lat0 = graph.nodes.reduce((sum, n) => sum + n.lat, 0) / graph.nodes.length;
    const lng0 = graph.nodes.reduce((sum, n) => sum + n.lng, 0) / graph.nodes.length;
    return { lat0, lng0 };
  }, [graph.nodes]);

  const { lat0, lng0 } = origin_point;
  const to_xy = useCallback((lat: number, lng: number) => project(lat, lng, lat0, lng0), [lat0, lng0]);

  const node_xy = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    for (const node of graph.nodes) map.set(node.id, to_xy(node.lat, node.lng));
    return map;
  }, [graph.nodes, to_xy]);

  useEffect(() => {
    const element = wrapper_ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      set_size({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit_all = useCallback(() => {
    set_view(fit_view([...node_xy.values()], size_ref.current.width, size_ref.current.height));
  }, [node_xy]);

  useEffect(() => {
    if (size.width === 0 || node_xy.size === 0) return;
    const key = `${node_xy.size}:${size.width > 0}`;
    if (fitted_for.current !== key) {
      fitted_for.current = key;
      fit_all();
    }
  }, [size.width, size.height, node_xy, fit_all]);

  const focus_key = props.focus?.key;
  useEffect(() => {
    const focus = props.focus;
    if (!focus || size.width === 0) return;
    const points = focus.node_ids.map((id) => node_xy.get(id)).filter((p): p is { x: number; y: number } => Boolean(p));
    if (points.length === 0) return;
    const next = fit_view(points, size.width, size.height, props.inset);
    set_view({ ...next, mpp: Math.max(next.mpp * 1.15, 0.6) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus_key, size.width > 0]);

  const clamp_mpp = (value: number) => Math.min(Math.max(value, 0.4), 40);

  const zoom_at = useCallback((factor: number, px: number, py: number) => {
    const current = view_ref.current;
    const { width, height } = size_ref.current;
    const next_mpp = clamp_mpp(current.mpp * factor);
    const wx = current.cx + (px - width / 2) * current.mpp;
    const wy = current.cy + (py - height / 2) * current.mpp;
    set_view({ cx: wx - (px - width / 2) * next_mpp, cy: wy - (py - height / 2) * next_mpp, mpp: next_mpp });
  }, []);

  useEffect(() => {
    const svg = svg_ref.current;
    if (!svg) return;
    const on_wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      zoom_at(Math.exp(event.deltaY * 0.0016), event.clientX - rect.left, event.clientY - rect.top);
    };
    svg.addEventListener('wheel', on_wheel, { passive: false });
    return () => svg.removeEventListener('wheel', on_wheel);
  }, [zoom_at]);

  const local_point = (event: { clientX: number; clientY: number }) => {
    const rect = svg_ref.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const world_of = (px: number, py: number) => {
    const current = view_ref.current;
    const { width, height } = size_ref.current;
    return { x: current.cx + (px - width / 2) * current.mpp, y: current.cy + (py - height / 2) * current.mpp };
  };

  const on_pointer_down = (event: React.PointerEvent<SVGSVGElement>) => {
    const point = local_point(event);
    pointers.current.set(event.pointerId, point);
    svg_ref.current?.setPointerCapture(event.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), mpp: view_ref.current.mpp };
      drag.current = null;
      return;
    }
    drag.current = { id: event.pointerId, x: point.x, y: point.y, cx: view_ref.current.cx, cy: view_ref.current.cy, moved: false };
  };

  const on_pointer_move = (event: React.PointerEvent<SVGSVGElement>) => {
    const point = local_point(event);
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, point);

    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const target = clamp_mpp((pinch.current.mpp * pinch.current.distance) / Math.max(distance, 1));
      zoom_at(target / view_ref.current.mpp, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }

    if (edit?.tool === 'add_node') {
      const world = world_of(point.x, point.y);
      set_ghost(world);
    }

    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = point.x - current.x;
    const dy = point.y - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 5) return;
    current.moved = true;
    set_view({ ...view_ref.current, cx: current.cx - dx * view_ref.current.mpp, cy: current.cy - dy * view_ref.current.mpp });
  };

  const on_pointer_up = (event: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const current = drag.current;
    drag.current = null;
    if (!current || current.moved || current.id !== event.pointerId) return;
    if ((event.target as Element).closest('[data-hit]')) return;
    const point = local_point(event);
    const world = world_of(point.x, point.y);
    const geo = unproject(world.x, world.y, lat0, lng0);
    if (edit) edit.on_canvas(geo.lat, geo.lng);
    else props.on_canvas_click?.(geo.lat, geo.lng);
  };

  const on_key_down = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (event.target !== event.currentTarget) return;
    const step = 60 * view_ref.current.mpp;
    const current = view_ref.current;
    const moves: Record<string, Partial<View>> = {
      ArrowLeft: { cx: current.cx - step },
      ArrowRight: { cx: current.cx + step },
      ArrowUp: { cy: current.cy - step },
      ArrowDown: { cy: current.cy + step },
    };
    if (moves[event.key]) {
      event.preventDefault();
      set_view({ ...current, ...moves[event.key] });
    } else if (event.key === '+' || event.key === '=') {
      zoom_at(0.8, size.width / 2, size.height / 2);
    } else if (event.key === '-') {
      zoom_at(1.25, size.width / 2, size.height / 2);
    } else if (event.key === '0') {
      fit_all();
    }
  };

  const mpp = view.mpp;
  const px = (value: number) => value * mpp;
  const view_box = `${view.cx - (size.width * mpp) / 2} ${view.cy - (size.height * mpp) / 2} ${Math.max(size.width * mpp, 1)} ${Math.max(size.height * mpp, 1)}`;

  const edge_by_id = useMemo(() => new Map(graph.edges.map((edge) => [edge.id, edge])), [graph.edges]);
  const route_edges = useMemo(() => new Set(route_edge_ids), [route_edge_ids]);
  const reach_nodes = props.reach ?? null;
  const reach_set = useMemo(() => new Set((reach_nodes ?? []).map((item) => item.node_id)), [reach_nodes]);
  const pin_by_node = useMemo(() => new Map(pins.map((pin) => [pin.node_id, pin])), [pins]);
  const route_station_set = useMemo(() => new Set(route_node_ids), [route_node_ids]);
  const interactive_nodes = Boolean(edit);

  const edge_points = (edge: GraphEdge) => {
    const a = node_xy.get(edge.from_node_id);
    const b = node_xy.get(edge.to_node_id);
    return a && b ? { a, b } : null;
  };

  const arrow = (a: { x: number; y: number }, b: { x: number; y: number }, size_px: number, key: string, color: string) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const s = px(size_px);
    return <path key={key} d={`M ${-s} ${-s * 0.7} L ${s * 0.6} 0 L ${-s} ${s * 0.7} Z`} transform={`translate(${mx} ${my}) rotate(${angle})`} fill={color} />;
  };

  const route_path = (edge_ids: number[]) =>
    edge_ids
      .map((id) => edge_by_id.get(id))
      .filter((edge): edge is GraphEdge => Boolean(edge))
      .map((edge) => edge_points(edge))
      .filter(Boolean) as { a: { x: number; y: number }; b: { x: number; y: number } }[];

  const station_label = (node: GraphNode) => node.type !== 'junction' && mpp < 1.6;

  const node_radius = (node: GraphNode) => (node.type === 'venue' ? 6 : node.type === 'place' ? 5 : 3.2);

  const origin_xy = props.origin ? to_xy(props.origin.lat, props.origin.lng) : null;
  const pin_xy = props.pin_marker ? to_xy(props.pin_marker.lat, props.pin_marker.lng) : null;

  return (
    <div ref={wrapper_ref} className="graph_canvas">
      <svg
        ref={svg_ref}
        className={`graph_svg${edit ? ` graph_svg_${edit.tool}` : ''}`}
        viewBox={view_box}
        role="group"
        aria-label={label}
        tabIndex={0}
        onPointerDown={on_pointer_down}
        onPointerMove={on_pointer_move}
        onPointerUp={on_pointer_up}
        onPointerCancel={on_pointer_up}
        onPointerLeave={() => set_ghost(null)}
        onKeyDown={on_key_down}
      >
        <defs>
          <pattern id="graph_grid" width={80} height={80} patternUnits="userSpaceOnUse">
            <circle cx={40} cy={40} r={px(1)} fill="var(--color-graph-grid)" />
          </pattern>
        </defs>
        <rect x={view.cx - (size.width * mpp) / 2} y={view.cy - (size.height * mpp) / 2} width={size.width * mpp} height={size.height * mpp} fill="var(--color-graph-bg)" />
        <rect x={view.cx - (size.width * mpp) / 2 - 80} y={view.cy - (size.height * mpp) / 2 - 80} width={size.width * mpp + 160} height={size.height * mpp + 160} fill="url(#graph_grid)" />

        {reach_nodes ? (
          <g className="graph_reach">
            {reach_nodes.map((item) => {
              const point = node_xy.get(item.node_id);
              return point ? <circle key={item.node_id} cx={point.x} cy={point.y} r={px(34)} fill="var(--color-graph-reach)" /> : null;
            })}
          </g>
        ) : null}

        <g className="graph_edges">
          {graph.edges.map((edge) => {
            const points = edge_points(edge);
            if (!points) return null;
            const selected = edit?.selected_edge_id === edge.id;
            const in_reach = reach_set.has(edge.from_node_id) && reach_set.has(edge.to_node_id);
            const stroke = edge.is_blocked ? 'var(--color-graph-blocked)' : selected ? 'var(--color-primary)' : 'var(--color-graph-edge)';
            return (
              <g key={edge.id}>
                <line
                  x1={points.a.x}
                  y1={points.a.y}
                  x2={points.b.x}
                  y2={points.b.y}
                  stroke={stroke}
                  strokeWidth={selected ? 4 : in_reach ? 3 : 2.2}
                  strokeDasharray={edge.is_blocked ? '2 6' : undefined}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={route_edges.size > 0 && !route_edges.has(edge.id) ? 0.7 : 1}
                />
                {edge.is_one_way ? arrow(points.a, points.b, 5, `arrow_${edge.id}`, edge.is_blocked ? 'var(--color-graph-blocked)' : 'var(--color-graph-node)') : null}
                {edge.is_blocked ? (
                  <g transform={`translate(${(points.a.x + points.b.x) / 2} ${(points.a.y + points.b.y) / 2})`}>
                    <circle r={px(8)} fill="var(--color-graph-bg)" stroke="var(--color-graph-blocked)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                    <path d={`M ${-px(3.4)} ${-px(3.4)} L ${px(3.4)} ${px(3.4)} M ${px(3.4)} ${-px(3.4)} L ${-px(3.4)} ${px(3.4)}`} stroke="var(--color-graph-blocked)" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </g>
                ) : null}
                {edit ? (
                  <line
                    data-hit=""
                    x1={points.a.x}
                    y1={points.a.y}
                    x2={points.b.x}
                    y2={points.b.y}
                    stroke="transparent"
                    strokeWidth={16}
                    vectorEffect="non-scaling-stroke"
                    className="graph_hit"
                    onClick={() => edit.tool !== 'add_node' && edit.on_edge(edge.id)}
                  />
                ) : null}
              </g>
            );
          })}
        </g>

        {alt_route_edge_ids.map((ids, index) => (
          <g key={`alt_${index}`}>
            {route_path(ids).map((segment, i) => (
              <line key={i} x1={segment.a.x} y1={segment.a.y} x2={segment.b.x} y2={segment.b.y} stroke="var(--color-graph-route)" strokeWidth={4} strokeLinecap="round" strokeDasharray="1 7" opacity={0.55} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        ))}

        {route_edge_ids.length > 0 ? (
          <g className="graph_route">
            {route_path(route_edge_ids).map((segment, i) => (
              <line key={`case_${i}`} x1={segment.a.x} y1={segment.a.y} x2={segment.b.x} y2={segment.b.y} stroke="var(--color-graph-bg)" strokeWidth={11} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
            {route_path(route_edge_ids).map((segment, i) => (
              <line key={`line_${i}`} x1={segment.a.x} y1={segment.a.y} x2={segment.b.x} y2={segment.b.y} stroke="var(--color-graph-route)" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
            {route_path(route_edge_ids).map((segment, i) => (
              <line key={`flow_${i}`} className="graph_flow" x1={segment.a.x} y1={segment.a.y} x2={segment.b.x} y2={segment.b.y} stroke="var(--color-graph-bg)" strokeWidth={1.6} strokeLinecap="round" strokeDasharray="1 9" vectorEffect="non-scaling-stroke" opacity={0.85} />
            ))}
          </g>
        ) : null}

        <g className="graph_nodes">
          {graph.nodes.map((node) => {
            const point = node_xy.get(node.id)!;
            const pin = pin_by_node.get(node.id);
            const on_route = route_station_set.has(node.id);
            const selected = edit?.selected_node_id === node.id || edit?.pending_from === node.id;
            const r = px(node_radius(node) + (selected ? 2 : 0));
            if (pin) return null;
            return (
              <g key={node.id} transform={`translate(${point.x} ${point.y})`}>
                <circle
                  r={r}
                  fill={node.type === 'junction' ? 'var(--color-graph-bg)' : 'var(--color-graph-bg)'}
                  stroke={selected ? 'var(--color-primary)' : on_route ? 'var(--color-graph-route)' : 'var(--color-graph-node)'}
                  strokeWidth={node.type === 'junction' ? 1.8 : 2.4}
                  vectorEffect="non-scaling-stroke"
                />
                {node.type === 'place' ? <circle r={r * 0.38} fill="var(--color-graph-node)" /> : null}
                {station_label(node) ? (
                  <text y={-px(10)} textAnchor="middle" fontSize={px(11)} className="graph_label" aria-hidden="true">
                    {node.name}
                  </text>
                ) : null}
                {interactive_nodes ? (
                  <circle
                    data-hit=""
                    r={px(14)}
                    fill="transparent"
                    className="graph_hit"
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.type} ${node.name}`}
                    onClick={() => edit?.on_node(node.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        edit?.on_node(node.id);
                      }
                    }}
                  />
                ) : null}
              </g>
            );
          })}
        </g>

        <g className="graph_pins">
          {graph.nodes.map((node) => {
            const pin = pin_by_node.get(node.id);
            if (!pin) return null;
            const point = node_xy.get(node.id)!;
            const selected = props.selected_event_id !== undefined && props.selected_event_id !== null && pin.event_ids.includes(props.selected_event_id);
            const color = line_color(pin.category_id);
            return (
              <g
                key={node.id}
                data-hit=""
                className="graph_pin"
                transform={`translate(${point.x} ${point.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${pin.title}${pin.event_ids.length > 1 ? ` and ${pin.event_ids.length - 1} more here` : ''}`}
                onClick={() => props.on_pin_select?.(pin.event_ids[0])}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    props.on_pin_select?.(pin.event_ids[0]);
                  }
                }}
              >
                {selected ? <circle r={px(19)} fill={color} opacity={0.2} /> : null}
                <circle r={px(selected ? 11.5 : 9.5)} fill="var(--color-graph-bg)" stroke={color} strokeWidth={3.4} vectorEffect="non-scaling-stroke" />
                <circle r={px(selected ? 5 : 3.6)} fill={color} />
                {pin.event_ids.length > 1 ? (
                  <g transform={`translate(${px(10)} ${-px(10)})`}>
                    <circle r={px(7)} fill="var(--color-text)" />
                    <text textAnchor="middle" dy={px(3.6)} fontSize={px(9.5)} fontWeight={700} fill="var(--color-bg)" aria-hidden="true">
                      {pin.event_ids.length}
                    </text>
                  </g>
                ) : null}
                {selected || mpp < 6 ? (
                  <text y={px(24)} textAnchor="middle" fontSize={px(11.5)} fontWeight={selected ? 700 : 500} className="graph_label" aria-hidden="true">
                    {pin.title.length > 22 ? `${pin.title.slice(0, 21)}…` : pin.title}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>

        {origin_xy ? (
          <g transform={`translate(${origin_xy.x} ${origin_xy.y})`} className="graph_origin">
            <circle r={px(15)} fill="var(--color-primary)" opacity={0.18} />
            <circle r={px(7)} fill="var(--color-primary)" stroke="var(--color-graph-bg)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            <text y={-px(17)} textAnchor="middle" fontSize={px(11.5)} fontWeight={700} className="graph_label" aria-hidden="true">
              {props.origin?.label}
            </text>
          </g>
        ) : null}

        {pin_xy ? (
          <g transform={`translate(${pin_xy.x} ${pin_xy.y})`}>
            <path d={`M 0 0 L ${-px(8)} ${-px(16)} A ${px(9)} ${px(9)} 0 1 1 ${px(8)} ${-px(16)} Z`} fill="var(--color-primary)" stroke="var(--color-graph-bg)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            <circle cy={-px(22)} r={px(3.5)} fill="var(--color-graph-bg)" />
          </g>
        ) : null}

        {edit?.tool === 'add_node' && ghost ? <circle cx={ghost.x} cy={ghost.y} r={px(6)} fill="none" stroke="var(--color-primary)" strokeWidth={2} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" /> : null}
      </svg>

      <div className="graph_controls">
        <IconButton icon="plus" label="Zoom in" onClick={() => zoom_at(0.75, size.width / 2, size.height / 2)} />
        <IconButton icon="minus" label="Zoom out" onClick={() => zoom_at(1.33, size.width / 2, size.height / 2)} />
        <IconButton icon="locate" label="Fit graph to screen" onClick={fit_all} />
      </div>

      {show_legend ? (
        <ul className="graph_legend" aria-label="Legend">
          <li>
            <span className="legend_swatch legend_station" /> Place
          </li>
          <li>
            <span className="legend_swatch legend_pin" /> Event
          </li>
          <li>
            <span className="legend_swatch legend_oneway" /> One way
          </li>
          <li>
            <span className="legend_swatch legend_closed" /> Closed
          </li>
          <li>
            <span className="legend_swatch legend_route" /> Route
          </li>
        </ul>
      ) : null}
    </div>
  );
}
