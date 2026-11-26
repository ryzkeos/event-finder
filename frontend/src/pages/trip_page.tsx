import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { use_graph } from '../api/data';
import type { MultiStopWarning, TravelMode, TripResponse } from '../api/types';
import { use_async } from '../api/use_async';
import { Button, IconButton } from '../components/ui/button';
import { Icon } from '../components/ui/icon';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_distance, format_duration, format_time, MODE_LABEL } from '../lib/format';
import { MapSurface } from '../map/map_surface';
import { use_origin } from '../state/origin';
import { use_trip } from '../state/trip';

const MODES: TravelMode[] = ['walk', 'bike', 'drive'];

function warning_text(warning: MultiStopWarning, titles: Map<number, string>): string {
  const title = (id: number) => titles.get(id) ?? `event ${id}`;
  if (warning.type === 'late_arrival') return `You Would Arrive at ${title(warning.event_id)} ${format_duration(warning.late_by_s)} After It Starts (${format_time(warning.arrival_at)}).`;
  if (warning.type === 'overlap') return `${title(warning.event_ids[0])} and ${title(warning.event_ids[1])} overlap in time.`;
  return `${title(warning.event_id)} cannot be reached from your start or the previous stop.`;
}

export function TripPage() {
  const trip = use_trip();
  const origin = use_origin();
  const graph = use_graph();
  const [mode, set_mode] = useState<TravelMode>('walk');
  const [leg, set_leg] = useState<number | null>(null);
  const start = origin.start_params();
  const key = JSON.stringify({ ids: trip.ids, mode, start });

  const state = use_async<TripResponse>(() => api.post<TripResponse>('/me/trip', { event_ids: trip.ids, mode, ...start }), [key], trip.ids.length > 0 && Boolean(start));
  const titles = useMemo(() => new Map((state.data?.events ?? []).map((event) => [event.id, event.title])), [state.data]);
  const result = state.data?.result;
  const selected_leg = leg !== null && result ? result.legs[leg] : null;

  return (
    <div className="page">
      <div className="page_head page_head_nowrap">
        <h1>Trip Planner</h1>
        <div className="page_actions">
          <div className="segmented" role="group" aria-label="Travel Mode">
            {MODES.map((item) => (
              <button key={item} type="button" aria-pressed={mode === item} onClick={() => set_mode(item)}>
                <Icon name={item === 'drive' ? 'car' : item} /> {MODE_LABEL[item]}
              </button>
            ))}
          </div>
          {trip.ids.length > 0 ? (
            <Button variant="danger" icon="trash" aria-label="Clear Trip" onClick={trip.clear}>
              <span className="btn_label">Clear</span>
            </Button>
          ) : null}
        </div>
      </div>

      {trip.ids.length === 0 ? (
        <EmptyState icon="route" title="Your Trip Is Empty" body="Open an Event and Tap Add to Trip. We Will Find a Good Order to Visit Them In." action={<Link to="/" className="btn btn_primary">Explore Events</Link>} />
      ) : !start ? (
        <EmptyState icon="locate" title="Set a Start First" body="Trips Begin From Your Start Point. Set It on the Explore Page or Pick a Saved Place." action={<Link to="/places" className="btn">Saved Places</Link>} />
      ) : state.loading && !state.data ? (
        <SkeletonRows count={4} height="4rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} title="Could Not Plan This Trip" />
      ) : result ? (
        <div className="trip_layout">
          <div className="stack">
            <p className="muted">
              {result.order.length} Stops, {format_duration(result.total_time_s)} of Travel, {format_distance(result.total_distance_m)}.
            </p>
            {result.warnings.length > 0 ? (
              <ul className="warning_list" aria-label="Warnings">
                {result.warnings.map((warning, index) => (
                  <li key={index}>
                    <Icon name="alert" />
                    <span>{warning_text(warning, titles)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <ol className="trip_stops">
              {result.order.map((stop, index) => {
                const event = state.data!.events.find((item) => item.id === stop.event_id);
                return (
                  <li key={stop.event_id}>
                    <button type="button" className={`trip_stop${leg === index ? ' trip_stop_selected' : ''}`} onClick={() => set_leg(leg === index ? null : index)} aria-pressed={leg === index}>
                      <span className="trip_num">{index + 1}</span>
                      <span className="alert_body">
                        <strong>{event?.title}</strong>
                        <span className="muted">
                          {event?.venue_name}. Travel {format_duration(stop.travel_time_s)}, Arrive {format_time(stop.arrival_at)}, Starts {format_time(stop.start_at)}
                        </span>
                      </span>
                    </button>
                    <IconButton icon="close" label={`Remove ${event?.title ?? 'stop'} From Trip`} onClick={() => trip.remove(stop.event_id)} />
                  </li>
                );
              })}
            </ol>
            {result.unreachable_event_ids.length > 0 ? <p className="muted">Unreachable Stops Are Left out of the Order Above.</p> : null}
          </div>
          <div className="trip_map">
            {graph.data ? (
              <MapSurface
                graph={graph.data}
                label="Trip"
                route={selected_leg}
                alt_routes={selected_leg ? [] : result.legs}
                origin={state.data ? { lat: state.data.origin.lat, lng: state.data.origin.lng, label: 'Start' } : null}
                focus={{ key: `${key}:${leg}`, node_ids: (selected_leg ?? { node_ids: result.legs.flatMap((item) => item.node_ids) }).node_ids }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

