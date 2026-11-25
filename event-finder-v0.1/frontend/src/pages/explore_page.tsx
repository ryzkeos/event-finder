import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { use_categories, use_graph } from '../api/data';
import type { EventListResponse, EventPin, Route, TravelMode } from '../api/types';
import { use_async, use_debounced } from '../api/use_async';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/icon';
import { EmptyState, ErrorState, Pagination, SkeletonRows } from '../components/ui/states';
import { DetailsPanel } from '../features/explore/details_panel';
import { EventRow } from '../features/explore/event_row';
import { active_filter_count, DEFAULT_FILTERS, SORT_LABEL, to_params, type Filters } from '../features/explore/filters';
import { FiltersPanel } from '../features/explore/filters_panel';
import { StartPicker } from '../features/explore/start_picker';
import { MapSurface } from '../map/map_surface';
import { use_origin } from '../state/origin';
import { use_toast } from '../state/toast';

const PAGE_SIZE = 20;

export function ExplorePage() {
  const params = useParams();
  const navigate = useNavigate();
  const toast = use_toast();
  const origin = use_origin();
  const selected_id = params.id ? Number(params.id) : null;

  const [filters, set_filters] = useState<Filters>(DEFAULT_FILTERS);
  const [page, set_page] = useState(1);
  const [show_filters, set_show_filters] = useState(false);
  const [list_open, set_list_open] = useState(false);
  const [picker_open, set_picker_open] = useState(false);
  const [tapping, set_tapping] = useState(false);
  const [routes, set_routes] = useState<{ list: Route[]; selected: number }>({ list: [], selected: 0 });
  const [focus_key, set_focus_key] = useState(0);

  const graph = use_graph();
  const categories = use_categories();
  const debounced = use_debounced(filters, 350);
  const start = origin.start_params();
  const start_key = JSON.stringify(start);
  const query = useMemo(() => to_params(debounced, start), [debounced, start_key]); // eslint-disable-line react-hooks/exhaustive-deps
  const query_key = JSON.stringify(query);

  const list = use_async<EventListResponse>((signal) => api.get<EventListResponse>('/events', { ...query, page, page_size: PAGE_SIZE }, signal), [query_key, page]);
  const pins = use_async<EventPin[]>(async (signal) => (await api.get<{ pins: EventPin[] }>('/events/map', query, signal)).pins, [query_key]);

  const update_filters = (next: Filters) => {
    set_filters(next);
    set_page(1);
  };

  const select = useCallback(
    (id: number) => {
      navigate(`/events/${id}`);
      set_list_open(false);
      set_focus_key((value) => value + 1);
    },
    [navigate],
  );

  const close_details = () => {
    set_routes({ list: [], selected: 0 });
    navigate('/');
  };

  const on_routes = useCallback((list_value: Route[], selected: number) => set_routes({ list: list_value, selected }), []);
  const on_mode = (mode: TravelMode) => update_filters({ ...filters, mode });

  const refresh = () => {
    list.reload();
    pins.reload();
  };

  const selected_pin = pins.data?.find((pin) => pin.id === selected_id);
  const selected_item = list.data?.items.find((item) => item.id === selected_id);
  const focus_node = selected_pin?.node_id ?? selected_item?.node_id ?? null;
  const focus = useMemo(() => {
    if (focus_node === null) return null;
    const ids = [focus_node];
    if (origin.snapped) ids.push(origin.snapped.node_id);
    return { key: `${selected_id}:${focus_key}`, node_ids: ids };
  }, [focus_node, selected_id, focus_key, origin.snapped]);

  const reach = useMemo(() => {
    if (!filters.max_minutes || !origin.snapped) return null;
    return (list.data?.items ?? []).filter((item) => item.route_time_s !== null).map((item) => ({ node_id: item.node_id, time_s: item.route_time_s as number }));
  }, [filters.max_minutes, origin.snapped, list.data]);

  const inset = useMemo(() => {
    if (!selected_id) return { right: 0, bottom: 0 };
    return window.innerWidth >= 832 ? { right: 416, bottom: 0 } : { right: 0, bottom: Math.round(window.innerHeight * 0.55) };
  }, [selected_id]);

  const on_map_click = (lat: number, lng: number) => {
    if (!tapping) return;
    set_tapping(false);
    origin.set_start({ kind: 'point', lat, lng, label: 'Dropped Pin' });
    toast.success('Start Set. Routes Now Begin There.');
  };

  const has_start = Boolean(start);
  const total = list.data?.total ?? 0;
  const filter_count = active_filter_count(filters);
  const route_time_view = has_start && (filters.sort === 'shortest_route_time' || Boolean(filters.max_minutes));

  return (
    <div className={`explore${selected_id ? ' explore_has_details' : ''}`}>
      <section className={`explore_panel${list_open ? ' explore_panel_open' : ''}`} aria-label="Events">
        <button type="button" className="panel_handle" onClick={() => set_list_open((value) => !value)} aria-expanded={list_open}>
          <span className="sheet_grip" aria-hidden="true" />
          <span>{list.loading && !list.data ? 'Loading Events' : `${total} ${total === 1 ? 'Event' : 'Events'}`}</span>
          <Icon name={list_open ? 'chevron_down' : 'chevron_up'} />
        </button>

        <div className="panel_inner">
          <div className="panel_search">
            <div className="field field_search">
              <input id="event_search" type="search" placeholder=" " value={filters.q} onChange={(event) => update_filters({ ...filters, q: event.target.value })} maxLength={100} />
              <label htmlFor="event_search">Search Events, Venues, Tags</label>
              <span className="field_search_icon" aria-hidden="true">
                <Icon name="search" />
              </span>
            </div>
          </div>

          <div className="panel_actions">
            <Button icon={origin.start ? 'pin' : 'locate'} onClick={() => set_picker_open(true)}>
              <span className="btn_text">{origin.start ? `From ${origin.start.label}` : 'Set Start'}</span>
            </Button>
            <Button icon="filter" aria-expanded={show_filters} aria-pressed={show_filters} onClick={() => set_show_filters((value) => !value)}>
              Filters{filter_count ? ` (${filter_count})` : ''}
            </Button>
            <div className="btn sort_button">
              <Icon name="sort" />
              <span className="btn_text">{SORT_LABEL[filters.sort]}</span>
              <select aria-label="Sort Events" value={filters.sort} onChange={(event) => update_filters({ ...filters, sort: event.target.value as Filters['sort'] })}>
                {(Object.keys(SORT_LABEL) as Filters['sort'][]).map((key) => (
                  <option key={key} value={key} disabled={!has_start && (key === 'nearest' || key === 'shortest_route_time')}>
                    {SORT_LABEL[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(origin.start && !origin.snapped) || (origin.snapped && origin.snapped.snapped_distance_m > 200) ? (
            <div className="row start_row">
              {origin.start && !origin.snapped ? <span className="muted">Finding the Nearest Road</span> : null}
              {origin.snapped && origin.snapped.snapped_distance_m > 200 ? <span className="badge badge_warning">Far From the Road Network</span> : null}
            </div>
          ) : null}

          {show_filters ? <FiltersPanel filters={filters} categories={categories.data ?? []} has_start={has_start} on_change={update_filters} /> : null}

          <div className="panel_list">
            {list.loading && !list.data ? (
              <SkeletonRows count={5} height="5.5rem" />
            ) : list.error ? (
              <ErrorState error={list.error} on_retry={list.reload} title="Could Not Load Events" />
            ) : list.data && list.data.items.length === 0 ? (
              <EmptyState
                icon="search"
                title="No Events Match"
                body="Try a Wider Time Window, Fewer Filters, or a Different Search."
                action={
                  filter_count || filters.q ? (
                    <Button onClick={() => update_filters({ ...DEFAULT_FILTERS, mode: filters.mode })}>Clear Search and Filters</Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <ul className="event_list" aria-busy={list.loading}>
                  {list.data?.items.map((item) => <EventRow key={item.id} event={item} selected={item.id === selected_id} on_select={select} show_route_time={route_time_view} />)}
                </ul>
                <Pagination page={page} page_size={PAGE_SIZE} total={total} on_page={set_page} />
              </>
            )}
          </div>
        </div>
      </section>

      <div className="explore_map">
        {graph.loading && !graph.data ? (
          <div className="surface_loading">
            <SkeletonRows count={1} height="100%" />
          </div>
        ) : graph.error ? (
          <ErrorState error={graph.error} on_retry={graph.reload} title="Could Not Load the Map" />
        ) : graph.data ? (
          <MapSurface
            graph={graph.data}
            label="Events"
            pins={pins.data ?? []}
            selected_event_id={selected_id}
            on_pin_select={select}
            route={routes.list[routes.selected] ?? null}
            alt_routes={routes.list.filter((_, index) => index !== routes.selected)}
            origin={origin.snapped ? { lat: origin.snapped.lat, lng: origin.snapped.lng, label: origin.start?.label ?? 'Start' } : null}
            reach={reach}
            focus={focus}
            inset={inset}
            on_map_click={tapping ? on_map_click : undefined}
          />
        ) : null}
        {tapping ? (
          <div className="tap_banner" role="status">
            <Icon name="pin" />
            <span>Tap the Map to Set Your Start.</span>
            <Button small onClick={() => set_tapping(false)}>
              Cancel
            </Button>
          </div>
        ) : null}
      </div>

      {selected_id ? (
        <aside className="explore_details" aria-label="Event Details">
          <DetailsPanel
            key={selected_id}
            event_id={selected_id}
            mode={filters.mode}
            on_mode={on_mode}
            on_close={close_details}
            on_changed={refresh}
            on_routes={on_routes}
            on_pick_start={() => set_picker_open(true)}
          />
        </aside>
      ) : null}

      <StartPicker open={picker_open} on_close={() => set_picker_open(false)} on_tap_map={() => set_tapping(true)} />
    </div>
  );
}
