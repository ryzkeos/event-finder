import type { EventListItem } from '../../api/types';
import { Icon } from '../../components/ui/icon';
import { Stars } from '../../components/ui/states';
import { line_style } from '../../lib/category_color';
import { format_distance, format_duration, format_money, format_when, PHASE_LABEL } from '../../lib/format';

interface Props {
  event: EventListItem;
  selected: boolean;
  on_select: (id: number) => void;
  show_route_time: boolean;
}

export function EventRow({ event, selected, on_select, show_route_time }: Props) {
  return (
    <li>
      <button type="button" className={`event_row${selected ? ' event_row_selected' : ''}`} style={line_style(event.category.id)} onClick={() => on_select(event.id)} aria-pressed={selected}>
        <span className="event_row_line" aria-hidden="true" />
        <span className="event_row_body">
          <span className="event_row_title">{event.title}</span>
          <span className="event_row_meta">
            {event.category.name} at {event.venue_name}
          </span>
          <span className="event_row_meta">{format_when(event.start_at, event.end_at)}</span>
          <span className="event_row_foot">
            <span>{format_money(event.price)}</span>
            {event.rating_avg !== null ? <Stars value={event.rating_avg} label={`Rated ${event.rating_avg.toFixed(1)} out of 5`} /> : null}
            {event.phase === 'ongoing' ? <span className="badge badge_success">{PHASE_LABEL.ongoing}</span> : null}
            {event.is_full ? <span className="badge badge_warning">Full</span> : null}
            {event.my_rsvp ? <span className="badge badge_info">{event.my_rsvp.status === 'going' ? 'Going' : 'Waitlisted'}</span> : null}
          </span>
        </span>
        <span className="event_row_side">
          {event.is_favorite ? <Icon name="heart" filled size={16} /> : null}
          {show_route_time && event.route_time_s !== null ? <strong>{format_duration(event.route_time_s)}</strong> : event.distance_m !== null ? <strong>{format_distance(event.distance_m)}</strong> : null}
          {show_route_time && event.route_time_s === null ? <span className="muted">No route</span> : null}
        </span>
      </button>
    </li>
  );
}
