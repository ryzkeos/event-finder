import { useEffect, useState } from 'react';
import { style_text } from '../../lib/text_style';
import { api } from '../../api/client';
import { use_graph } from '../../api/data';
import type { EventView, Route, RoutesResponse, TravelMode } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/ui/icon';
import { ErrorState, SkeletonRows } from '../../components/ui/states';
import { format_distance, format_duration, format_time, MODE_LABEL } from '../../lib/format';
import { use_origin } from '../../state/origin';

interface Props {
  event: EventView;
  mode: TravelMode;
  on_mode: (mode: TravelMode) => void;
  on_routes: (routes: Route[], selected: number) => void;
  on_pick_start: () => void;
}

const MODES: TravelMode[] = ['walk', 'bike', 'drive'];

export function RoutesSection({ event, mode, on_mode, on_routes, on_pick_start }: Props) {
  const origin = use_origin();
  const graph = use_graph();
  const params = origin.start_params();
  const closed = event.phase === 'ended' || event.phase === 'cancelled';
  const [selected, set_selected] = useState(0);
  const key = JSON.stringify(params);

  const state = use_async<RoutesResponse>((signal) => api.get<RoutesResponse>(`/events/${event.id}/routes`, { mode, ...params }, signal), [event.id, mode, key], Boolean(params) && !closed);

  useEffect(() => set_selected(0), [event.id, mode, key]);

  const region_of = (node_id: number | undefined) => graph.data?.nodes.find((node) => node.id === node_id)?.region ?? null;
  const start_region = region_of(origin.snapped?.node_id);
  const event_region = region_of(event.node_id);
  const other_area = start_region !== null && event_region !== null && start_region !== event_region;

  const routes = state.data?.routes ?? [];
  useEffect(() => {
    on_routes(routes, selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data, selected]);
  useEffect(() => () => on_routes([], 0), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="routes" aria-label="Routes">
      <div className="row routes_head">
        <h3>Getting There</h3>
        <div className="segmented segmented_full" role="group" aria-label="Travel Mode">
          {MODES.map((item) => (
            <button key={item} type="button" aria-pressed={mode === item} onClick={() => on_mode(item)}>
              <Icon name={item === 'drive' ? 'car' : item} /> {MODE_LABEL[item]}
            </button>
          ))}
        </div>
      </div>

      {closed ? (
        <p className="muted">{event.phase === 'ended' ? 'This Event Has Ended, so There Is No Route to Plan.' : 'This Event Was Cancelled, so There Is No Route to Plan.'}</p>
      ) : !params ? (
        <div className="state_inline state_inline_center">
          <p>Set Where You Are Starting From to See Routes and When to Leave.</p>
          <Button icon="locate" onClick={on_pick_start}>
            Set Start
          </Button>
        </div>
      ) : state.loading ? (
        <SkeletonRows count={2} height="4.5rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} title="Could Not Load Routes" />
      ) : state.data?.no_route ? (
        <div className="state_inline state_inline_warning" role="status">
          <Icon name="block" />
          <div>
            <strong>No Route Found</strong>
            <p>{style_text(state.data.message ?? '')}</p>
            <p className="muted">{other_area ? `Your start is in ${start_region} and this event is in ${event_region}. The two areas are not connected by roads here. Pick a start in ${event_region}.` : 'Try Another Travel Mode or a Different Start.'}</p>
          </div>
        </div>
      ) : (
        <>
          {state.data?.leave_by ? (
            <p className={`leave_by${state.data.leave_by.is_late ? ' leave_by_late' : ''}`} role="status">
              <Icon name="clock" />
              {state.data.leave_by.is_late ? (
                <span>
                  You Are Already Late for the Start. The Trip Takes {format_duration(state.data.leave_by.route_time_s)}.
                </span>
              ) : (
                <span>
                  Leave by <strong>{format_time(state.data.leave_by.leave_at)}</strong> to Arrive With a {Math.round(state.data.leave_by.buffer_s / 60)} min Buffer.
                </span>
              )}
            </p>
          ) : null}
          <ul className="route_list" role="radiogroup" aria-label="Route Options">
            {routes.map((route, index) => (
              <li key={index}>
                <button type="button" role="radio" aria-checked={selected === index} className={`route_card${selected === index ? ' route_card_selected' : ''}`} onClick={() => set_selected(index)}>
                  <span className="route_time">{format_duration(route.total_time_s)}</span>
                  <span className="muted">{format_distance(route.total_distance_m)}</span>
                  {index === 0 ? <span className="badge badge_success">Recommended</span> : <span className="badge">Option {index + 1}</span>}
                  {route.traffic_multiplier > 1 ? <span className="badge badge_warning">Traffic x{route.traffic_multiplier}</span> : null}
                </button>
              </li>
            ))}
          </ul>
          {routes[selected] ? (
            <details className="directions">
              <summary>Directions ({routes[selected].steps.length} Steps)</summary>
              <ol>
                {routes[selected].steps.map((step, index) => (
                  <li key={index}>
                    <span>{style_text(step.instruction)}</span>
                    <span className="muted">
                      {format_distance(step.distance_m)}, {format_duration(step.time_s)}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
        </>
      )}
    </section>
  );
}

