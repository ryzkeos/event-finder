import { z } from 'zod';
import { TRAVEL_MODES } from '../graph/index.js';
import { date_window } from '../utils/time.js';
import { origin_fields } from './origin.js';
import { phase_sql, type EventPhase } from './phase.js';

const csv = <T extends z.ZodType>(item: T) =>
  z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    )
    .pipe(z.array(item).max(20) as unknown as z.ZodType<z.output<T>[], string[]>);

const bool_param = z.enum(['true', 'false']).transform((value) => value === 'true');
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use the format YYYY-MM-DD');

export const SORT_OPTIONS = ['nearest', 'soonest', 'shortest_route_time', 'highest_rated'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const event_list_query = z
  .object({
    q: z.string().trim().max(100).optional(),
    category_ids: csv(z.coerce.number().int().positive()).optional(),
    date_range: z.enum(['today', 'this_week', 'this_weekend', 'custom']).optional(),
    from: ymd.optional(),
    to: ymd.optional(),
    phase: csv(z.enum(['upcoming', 'ongoing', 'ended'])).optional(),
    is_free: bool_param.optional(),
    price_min: z.coerce.number().min(0).optional(),
    price_max: z.coerce.number().min(0).optional(),
    min_rating: z.coerce.number().min(1).max(5).optional(),
    tags: csv(z.string().toLowerCase().min(1).max(40)).optional(),
    radius_m: z.coerce.number().positive().max(200_000).optional(),
    max_minutes: z.coerce.number().positive().max(600).optional(),
    by_route: bool_param.optional(),
    mode: z.enum(TRAVEL_MODES).default('walk'),
    depart_at: z.coerce.date().optional(),
    sort: z.enum(SORT_OPTIONS).optional(),
    page: z.coerce.number().int().min(1).default(1),
    page_size: z.coerce.number().int().min(1).max(100).default(20),
    ...origin_fields,
  })
  .superRefine((value, context) => {
    if (value.from && value.to && value.from > value.to) {
      context.addIssue({ code: 'custom', path: ['to'], message: 'must not be before from' });
    }
    if (value.price_min !== undefined && value.price_max !== undefined && value.price_min > value.price_max) {
      context.addIssue({ code: 'custom', path: ['price_max'], message: 'must not be below price_min' });
    }
    if (value.date_range === 'custom' && !value.from) {
      context.addIssue({ code: 'custom', path: ['from'], message: 'is required for a custom date range' });
    }
  });

export type EventListQuery = z.infer<typeof event_list_query>;

const escape_like = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);
const marks = (count: number) => new Array(count).fill('?').join(', ');

export function build_event_filters(query: EventListQuery, now: Date): { where: string; params: unknown[] } {
  const where: string[] = ['e.deleted_at IS NULL', `e.status = 'published'`];
  const params: unknown[] = [];

  const phases: EventPhase[] = query.phase && query.phase.length > 0 ? query.phase : ['upcoming', 'ongoing'];
  const phase = phase_sql(phases, now);
  where.push(phase.sql);
  params.push(...phase.params);

  if (query.category_ids && query.category_ids.length > 0) {
    where.push(`e.category_id IN (${marks(query.category_ids.length)})`);
    params.push(...query.category_ids);
  }

  if (query.is_free !== undefined) {
    where.push('e.is_free = ?');
    params.push(query.is_free ? 1 : 0);
  }
  if (query.price_min !== undefined) {
    where.push('e.price >= ?');
    params.push(query.price_min);
  }
  if (query.price_max !== undefined) {
    where.push('e.price <= ?');
    params.push(query.price_max);
  }

  const range = query.date_range ?? (query.from ? 'custom' : undefined);
  if (range) {
    const window = date_window(range, now, { from: query.from, to: query.to });
    where.push('e.start_at < ? AND e.end_at > ?');
    params.push(window.to.toISOString(), window.from.toISOString());
  }

  if (query.q) {
    const pattern = `%${escape_like(query.q)}%`;
    where.push(
      `(e.title LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\' OR e.venue_name LIKE ? ESCAPE '\\'
        OR e.organizer_name LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM event_tag t WHERE t.event_id = e.id AND t.tag LIKE ? ESCAPE '\\'))`,
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  if (query.tags && query.tags.length > 0) {
    where.push(
      `EXISTS (SELECT 1 FROM event_tag t WHERE t.event_id = e.id AND lower(t.tag) IN (${marks(query.tags.length)}))`,
    );
    params.push(...query.tags);
  }

  if (query.min_rating !== undefined) {
    where.push('(SELECT AVG(v.rating) FROM review v WHERE v.event_id = e.id AND v.is_hidden = 0) >= ?');
    params.push(query.min_rating);
  }

  return { where: where.join(' AND '), params };
}
