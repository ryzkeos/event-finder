import type { TravelMode } from '../../api/types';

export interface Filters {
  q: string;
  category_ids: number[];
  date_range: '' | 'today' | 'this_week' | 'this_weekend' | 'custom';
  from: string;
  to: string;
  is_free: '' | 'true' | 'false';
  price_max: string;
  min_rating: string;
  max_minutes: string;
  by_route: boolean;
  include_ended: boolean;
  mode: TravelMode;
  sort: 'soonest' | 'nearest' | 'shortest_route_time' | 'highest_rated';
}

export const DEFAULT_FILTERS: Filters = {
  q: '',
  category_ids: [],
  date_range: '',
  from: '',
  to: '',
  is_free: '',
  price_max: '',
  min_rating: '',
  max_minutes: '',
  by_route: true,
  include_ended: false,
  mode: 'walk',
  sort: 'soonest',
};

export const SORT_LABEL: Record<Filters['sort'], string> = {
  soonest: 'Soonest',
  nearest: 'Nearest',
  shortest_route_time: 'Shortest trip',
  highest_rated: 'Top rated',
};

export function active_filter_count(filters: Filters): number {
  let count = 0;
  if (filters.category_ids.length) count += 1;
  if (filters.date_range) count += 1;
  if (filters.is_free) count += 1;
  if (filters.price_max) count += 1;
  if (filters.min_rating) count += 1;
  if (filters.max_minutes) count += 1;
  if (filters.include_ended) count += 1;
  return count;
}

export function to_params(filters: Filters, start: Record<string, number> | null): Record<string, string | number | boolean | undefined> {
  const has_start = Boolean(start);
  const sort = !has_start && (filters.sort === 'nearest' || filters.sort === 'shortest_route_time') ? 'soonest' : filters.sort;
  return {
    q: filters.q.trim() || undefined,
    category_ids: filters.category_ids.length ? filters.category_ids.join(',') : undefined,
    date_range: filters.date_range || undefined,
    from: filters.date_range === 'custom' ? filters.from || undefined : undefined,
    to: filters.date_range === 'custom' ? filters.to || undefined : undefined,
    is_free: filters.is_free || undefined,
    price_max: filters.is_free === 'true' ? undefined : filters.price_max || undefined,
    min_rating: filters.min_rating || undefined,
    max_minutes: has_start ? filters.max_minutes || undefined : undefined,
    by_route: has_start && filters.max_minutes ? filters.by_route : undefined,
    phase: filters.include_ended ? 'upcoming,ongoing,ended' : undefined,
    mode: filters.mode,
    sort,
    ...(start ?? {}),
  };
}
