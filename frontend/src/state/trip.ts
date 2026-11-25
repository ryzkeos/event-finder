import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'event_finder_trip';
const CHANGED = 'event_finder_trip_changed';
const MAX_STOPS = 10;
const EMPTY: number[] = [];
let cached_raw: string | null = null;
let cached_value: number[] = EMPTY;

function read(): number[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached_value;
  }
  if (raw === cached_raw) return cached_value;
  cached_raw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    cached_value = Array.isArray(parsed) ? parsed.filter((item): item is number => Number.isInteger(item)) : EMPTY;
  } catch {
    cached_value = EMPTY;
  }
  return cached_value;
}

function write(ids: number[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    cached_raw = JSON.stringify(ids);
    cached_value = ids;
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener('storage', listener);
  };
}

export function use_trip() {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY);
  const add = useCallback((id: number): boolean => {
    const current = read();
    if (current.includes(id)) return true;
    if (current.length >= MAX_STOPS) return false;
    write([...current, id]);
    return true;
  }, []);
  const remove = useCallback((id: number) => write(read().filter((item) => item !== id)), []);
  const clear = useCallback(() => write([]), []);
  return { ids, add, remove, clear, max: MAX_STOPS };
}
