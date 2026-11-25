import { useEffect, useState } from 'react';
import { api } from './client';
import type { Category, GraphData } from './types';
import { use_async, type AsyncState } from './use_async';

let graph_cache: GraphData | null = null;

export function invalidate_graph(): void {
  graph_cache = null;
}

export function use_graph(): AsyncState<GraphData> {
  const state = use_async<GraphData>(async (signal) => {
    if (graph_cache) return graph_cache;
    const data = await api.get<GraphData>('/graph', undefined, signal);
    graph_cache = data;
    return data;
  }, []);
  return state;
}

export function use_categories(): AsyncState<Category[]> {
  return use_async<Category[]>(async (signal) => (await api.get<{ categories: Category[] }>('/categories', undefined, signal)).categories, []);
}

export function use_online(): boolean {
  const [online, set_online] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => set_online(true);
    const off = () => set_online(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
