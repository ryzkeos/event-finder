export type EventPhase = 'upcoming' | 'ongoing' | 'ended';
export type DisplayPhase = EventPhase | 'cancelled';
export type EventStatus = 'draft' | 'published' | 'cancelled';

export function compute_phase(start_at: string, end_at: string, now: Date = new Date()): EventPhase {
  const time = now.getTime();
  if (time < Date.parse(start_at)) return 'upcoming';
  if (time <= Date.parse(end_at)) return 'ongoing';
  return 'ended';
}

export function display_phase(
  status: EventStatus,
  start_at: string,
  end_at: string,
  now: Date = new Date(),
): DisplayPhase {
  return status === 'cancelled' ? 'cancelled' : compute_phase(start_at, end_at, now);
}

export function phase_sql(phases: EventPhase[], now: Date): { sql: string; params: string[] } {
  const now_iso = now.toISOString();
  const parts: string[] = [];
  const params: string[] = [];

  for (const phase of phases) {
    if (phase === 'upcoming') {
      parts.push('e.start_at > ?');
      params.push(now_iso);
    } else if (phase === 'ongoing') {
      parts.push('(e.start_at <= ? AND e.end_at >= ?)');
      params.push(now_iso, now_iso);
    } else {
      parts.push('e.end_at < ?');
      params.push(now_iso);
    }
  }

  return { sql: `(${parts.join(' OR ')})`, params };
}
