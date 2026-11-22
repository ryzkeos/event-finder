import { config } from '../config.js';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

export type DateRange = 'today' | 'this_week' | 'this_weekend' | 'custom';

function utc_offset_minutes(timezone: string, at: Date): number {
  const text =
    new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(text);
  if (!match) return 0;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
}

export function local_date_string(at: Date, timezone = config.timezone): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(at);
}

export function local_midnight_utc(ymd: string, timezone = config.timezone): Date {
  const guess = Date.parse(`${ymd}T00:00:00Z`);
  const first_offset = utc_offset_minutes(timezone, new Date(guess));
  let result = guess - first_offset * MINUTE_MS;
  const second_offset = utc_offset_minutes(timezone, new Date(result));
  if (second_offset !== first_offset) result = guess - second_offset * MINUTE_MS;
  return new Date(result);
}

export function add_local_days(ymd: string, days: number): string {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const weekday_of = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

export function date_window(
  range: DateRange,
  now: Date,
  custom: { from?: string; to?: string } = {},
): { from: Date; to: Date } {
  const today = local_date_string(now);

  if (range === 'today') {
    return { from: local_midnight_utc(today), to: local_midnight_utc(add_local_days(today, 1)) };
  }

  if (range === 'this_week') {
    const days_since_monday = (weekday_of(today) + 6) % 7;
    const monday = add_local_days(today, -days_since_monday);
    return { from: local_midnight_utc(monday), to: local_midnight_utc(add_local_days(monday, 7)) };
  }

  if (range === 'this_weekend') {
    const day = weekday_of(today);
    const saturday = day === 0 ? add_local_days(today, -1) : add_local_days(today, 6 - day);
    return { from: local_midnight_utc(saturday), to: local_midnight_utc(add_local_days(saturday, 2)) };
  }

  const from_day = custom.from ?? today;
  const to_day = custom.to ?? from_day;
  return { from: local_midnight_utc(from_day), to: local_midnight_utc(add_local_days(to_day, 1)) };
}

export function format_local_time(at: Date, timezone = config.timezone): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(at);
}
