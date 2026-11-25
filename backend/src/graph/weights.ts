import { config } from '../config.js';
import { TRAVEL_MODES, type TravelMode } from './types.js';

const EARTH_RADIUS_M = 6371008.8;
const to_rad = (deg: number) => (deg * Math.PI) / 180;

export function haversine_m(a_lat: number, a_lng: number, b_lat: number, b_lng: number): number {
  const d_lat = to_rad(b_lat - a_lat);
  const d_lng = to_rad(b_lng - a_lng);
  const h =
    Math.sin(d_lat / 2) ** 2 +
    Math.cos(to_rad(a_lat)) * Math.cos(to_rad(b_lat)) * Math.sin(d_lng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing_deg(a_lat: number, a_lng: number, b_lat: number, b_lng: number): number {
  const d_lng = to_rad(b_lng - a_lng);
  const y = Math.sin(d_lng) * Math.cos(to_rad(b_lat));
  const x =
    Math.cos(to_rad(a_lat)) * Math.sin(to_rad(b_lat)) -
    Math.sin(to_rad(a_lat)) * Math.cos(to_rad(b_lat)) * Math.cos(d_lng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function time_for_mode(distance_m: number, mode: TravelMode): number {
  return Math.max(1, Math.round(distance_m / config.speeds_mps[mode]));
}

export function times_from_distance(distance_m: number) {
  const [walk, bike, drive] = TRAVEL_MODES.map((mode) => time_for_mode(distance_m, mode));
  return { walk_time_s: walk, bike_time_s: bike, drive_time_s: drive };
}

export function round_distance(value: number): number {
  return Math.round(value * 10) / 10;
}

export function is_valid_weight(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
