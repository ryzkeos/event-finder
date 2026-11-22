import { config } from '../config.js';
import type { DayType, TrafficRule } from './types.js';

export function get_local_parts(date: Date, timezone: string): { day_type: DayType; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);

  return {
    day_type: weekday === 'Sat' || weekday === 'Sun' ? 'weekend' : 'weekday',
    hour: Number.isFinite(hour) ? hour % 24 : 0,
  };
}

function hour_in_range(hour: number, start_hour: number, end_hour: number): boolean {
  if (start_hour === end_hour) return false;
  if (start_hour < end_hour) return hour >= start_hour && hour < end_hour;
  return hour >= start_hour || hour < end_hour;
}

export function traffic_multiplier_at(rules: TrafficRule[], depart_at: Date): number {
  const { day_type, hour } = get_local_parts(depart_at, config.timezone);
  let multiplier = 1;
  for (const rule of rules) {
    if (rule.day_type !== day_type) continue;
    if (!Number.isFinite(rule.multiplier) || rule.multiplier <= 0) continue;
    if (!hour_in_range(hour, rule.start_hour, rule.end_hour)) continue;
    multiplier = Math.max(multiplier, rule.multiplier);
  }
  return multiplier;
}
