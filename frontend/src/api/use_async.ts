import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export interface AsyncState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
  set_data: (value: T | null | ((previous: T | null) => T | null)) => void;
}

export function use_async<T>(load: (signal: AbortSignal) => Promise<T>, deps: DependencyList, enabled = true): AsyncState<T> {
  const [data, set_data] = useState<T | null>(null);
  const [error, set_error] = useState<unknown>(null);
  const [loading, set_loading] = useState(enabled);
  const [tick, set_tick] = useState(0);
  const load_ref = useRef(load);
  load_ref.current = load;

  useEffect(() => {
    if (!enabled) {
      set_loading(false);
      return;
    }
    const controller = new AbortController();
    set_loading(true);
    set_error(null);
    load_ref
      .current(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        set_data(value);
        set_loading(false);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted || (caught as { name?: string }).name === 'AbortError') return;
        set_error(caught);
        set_loading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);

  const reload = useCallback(() => set_tick((value) => value + 1), []);
  return { data, error, loading, reload, set_data };
}

export function use_debounced<T>(value: T, delay_ms = 300): T {
  const [debounced, set_debounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => set_debounced(value), delay_ms);
    return () => window.clearTimeout(timer);
  }, [value, delay_ms]);
  return debounced;
}
