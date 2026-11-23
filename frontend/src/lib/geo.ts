const EARTH_RADIUS_M = 6371008.8;
const to_rad = (deg: number) => (deg * Math.PI) / 180;

export function haversine_m(a_lat: number, a_lng: number, b_lat: number, b_lng: number): number {
  const d_lat = to_rad(b_lat - a_lat);
  const d_lng = to_rad(b_lng - a_lng);
  const h = Math.sin(d_lat / 2) ** 2 + Math.cos(to_rad(a_lat)) * Math.cos(to_rad(b_lat)) * Math.sin(d_lng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface Bounds {
  min_lat: number;
  max_lat: number;
  min_lng: number;
  max_lng: number;
}

export function bounds_of(points: { lat: number; lng: number }[]): Bounds | null {
  if (points.length === 0) return null;
  let min_lat = Infinity;
  let max_lat = -Infinity;
  let min_lng = Infinity;
  let max_lng = -Infinity;
  for (const point of points) {
    min_lat = Math.min(min_lat, point.lat);
    max_lat = Math.max(max_lat, point.lat);
    min_lng = Math.min(min_lng, point.lng);
    max_lng = Math.max(max_lng, point.lng);
  }
  return { min_lat, max_lat, min_lng, max_lng };
}
