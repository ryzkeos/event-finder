import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { Origin } from '../api/types';

export type StartPoint =
  | { kind: 'point'; lat: number; lng: number; label: string }
  | { kind: 'saved_place'; id: number; label: string }
  | { kind: 'node'; id: number; label: string };

interface OriginApi {
  start: StartPoint | null;
  snapped: Origin | null;
  set_start: (value: StartPoint | null) => void;
  start_params: () => Record<string, number> | null;
  locate: () => Promise<void>;
}

const STORAGE_KEY = 'event_finder_start';
const OriginContext = createContext<OriginApi | null>(null);

function read_start(): StartPoint | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StartPoint) : null;
  } catch {
    return null;
  }
}

export function params_of(start: StartPoint | null): Record<string, number> | null {
  if (!start) return null;
  if (start.kind === 'point') return { lat: start.lat, lng: start.lng };
  if (start.kind === 'saved_place') return { saved_place_id: start.id };
  return { node_id: start.id };
}

export function OriginProvider({ children }: { children: ReactNode }) {
  const [start, set_start_state] = useState<StartPoint | null>(read_start);
  const [snapped, set_snapped] = useState<Origin | null>(null);

  const set_start = useCallback((value: StartPoint | null) => {
    set_start_state(value);
    try {
      if (value) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    if (!start) {
      set_snapped(null);
      return;
    }
    let active = true;
    if (start.kind === 'point') {
      api
        .get<{ node: { id: number; lat: number; lng: number }; distance_m: number }>('/graph/snap', { lat: start.lat, lng: start.lng })
        .then((response) => active && set_snapped({ source: 'point', node_id: response.node.id, lat: start.lat, lng: start.lng, snapped_distance_m: response.distance_m }))
        .catch(() => active && set_snapped(null));
    } else {
      api
        .get<{ nodes: { id: number; lat: number; lng: number }[] }>('/graph')
        .then(async (graph) => {
          if (!active) return;
          if (start.kind === 'node') {
            const node = graph.nodes.find((item) => item.id === start.id);
            set_snapped(node ? { source: 'node', node_id: node.id, lat: node.lat, lng: node.lng, snapped_distance_m: 0 } : null);
            return;
          }
          const places = await api.get<{ places: { id: number; lat: number; lng: number; node_id: number | null }[] }>('/me/places');
          const place = places.places.find((item) => item.id === start.id);
          set_snapped(place && place.node_id !== null ? { source: 'saved_place', node_id: place.node_id, lat: place.lat, lng: place.lng, snapped_distance_m: 0 } : null);
        })
        .catch(() => active && set_snapped(null));
    }
    return () => {
      active = false;
    };
  }, [start]);

  const locate = useCallback(
    () =>
      new Promise<void>((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('Your browser cannot share its location.'));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (position) => {
            set_start({ kind: 'point', lat: position.coords.latitude, lng: position.coords.longitude, label: 'My location' });
            resolve();
          },
          () => reject(new Error('Location is blocked. Tap the map or pick a saved place instead.')),
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
        );
      }),
    [set_start],
  );

  const value = useMemo<OriginApi>(() => ({ start, snapped, set_start, start_params: () => params_of(start), locate }), [start, snapped, set_start, locate]);
  return <OriginContext.Provider value={value}>{children}</OriginContext.Provider>;
}

export function use_origin(): OriginApi {
  const value = useContext(OriginContext);
  if (!value) throw new Error('use_origin needs OriginProvider');
  return value;
}
