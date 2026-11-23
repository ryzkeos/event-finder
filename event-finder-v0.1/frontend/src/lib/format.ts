const TIME_ZONE = 'Asia/Manila';

const date_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' });
const time_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });
const full_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const NONE = 'Not set';

export function format_date(iso: string | null | undefined): string {
  return iso ? date_formatter.format(new Date(iso)) : NONE;
}

export function format_time(iso: string | null | undefined): string {
  return iso ? time_formatter.format(new Date(iso)) : NONE;
}

export function format_datetime(iso: string | null | undefined): string {
  return iso ? full_formatter.format(new Date(iso)) : NONE;
}

export function format_when(start_iso: string, end_iso: string): string {
  const same_day = date_formatter.format(new Date(start_iso)) === date_formatter.format(new Date(end_iso));
  return same_day
    ? `${format_date(start_iso)}, ${format_time(start_iso)} to ${format_time(end_iso)}`
    : `${format_date(start_iso)} ${format_time(start_iso)} to ${format_date(end_iso)} ${format_time(end_iso)}`;
}

export function format_money(value: number | null | undefined): string {
  if (value === null || value === undefined) return NONE;
  if (value === 0) return 'Free';
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(value);
}

export function format_duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return NONE;
  if (seconds < 60) return seconds <= 0 ? '0 min' : '1 min';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function format_distance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return NONE;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}

export function format_relative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return format_date(iso);
}

export function format_rating(value: number | null): string {
  return value === null ? 'No ratings yet' : value.toFixed(1);
}

export function to_local_input(iso: string | null | undefined): string {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${pick('year')}-${pick('month')}-${pick('day')}T${pick('hour')}:${pick('minute')}`;
}

export function from_local_input(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+08:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function today_input(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

export const MODE_LABEL = { walk: 'Walk', bike: 'Bike', drive: 'Drive' } as const;

export const PHASE_LABEL = { upcoming: 'Upcoming', ongoing: 'Happening now', ended: 'Ended', cancelled: 'Cancelled' } as const;

export const STATUS_LABEL = { draft: 'Draft', published: 'Published', cancelled: 'Cancelled' } as const;

export const NOTIFICATION_LABEL: Record<string, string> = {
  waitlist_promoted: 'Waitlist',
  event_cancelled: 'Cancelled',
  event_changed: 'Updated',
  event_starting_soon: 'Starting soon',
  leave_now: 'Time to leave',
};

export function share_url(event_id: number): string {
  return `${window.location.origin}/events/${event_id}`;
}
