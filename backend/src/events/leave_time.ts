import { config } from '../config.js';
import { dijkstra, type TravelMode } from '../graph/index.js';

export interface LeavePlan {
  leave_at: Date;
  depart_at: Date;
  route_time_s: number;
  buffer_s: number;
}

const MAX_ITERATIONS = 4;

export function plan_leave(
  origin_node_id: number,
  event_node_id: number,
  mode: TravelMode,
  start_at: Date,
  now: Date,
): LeavePlan | null {
  const buffer_ms = config.leave_buffer_s * 1000;
  const tried: { leave_ms: number; route_time_s: number }[] = [];
  let depart_at = start_at;
  let converged = false;

  for (let step = 0; step < MAX_ITERATIONS; step++) {
    const route = dijkstra(origin_node_id, event_node_id, { mode, depart_at });
    if (!route) return null;

    const leave_ms = start_at.getTime() - route.total_time_s * 1000 - buffer_ms;
    tried.push({ leave_ms, route_time_s: route.total_time_s });

    if (Math.abs(leave_ms - depart_at.getTime()) < 1000) {
      converged = true;
      break;
    }
    depart_at = new Date(leave_ms);
  }

  const chosen = converged
    ? tried[tried.length - 1]
    : tried.reduce((earliest, item) => (item.leave_ms < earliest.leave_ms ? item : earliest));

  return {
    leave_at: new Date(chosen.leave_ms),
    depart_at: new Date(Math.max(chosen.leave_ms, now.getTime())),
    route_time_s: chosen.route_time_s,
    buffer_s: config.leave_buffer_s,
  };
}
