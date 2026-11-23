import { useState } from 'react';
import { api, error_message } from '../../api/client';
import type { EventDetail, EventView, Route, TravelMode } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button, IconButton } from '../../components/ui/button';
import { TextAreaField } from '../../components/ui/fields';
import { Icon } from '../../components/ui/icon';
import { use_confirm } from '../../components/ui/modal';
import { ErrorState, RatingInput, SkeletonRows, Stars } from '../../components/ui/states';
import { line_style } from '../../lib/category_color';
import { format_datetime, format_money, format_when, PHASE_LABEL, share_url } from '../../lib/format';
import { use_toast } from '../../state/toast';
import { use_trip } from '../../state/trip';
import { RoutesSection } from './routes_section';

interface Props {
  event_id: number;
  mode: TravelMode;
  on_mode: (mode: TravelMode) => void;
  on_close: () => void;
  on_changed: () => void;
  on_routes: (routes: Route[], selected: number) => void;
  on_pick_start: () => void;
}

export function DetailsPanel({ event_id, mode, on_mode, on_close, on_changed, on_routes, on_pick_start }: Props) {
  const state = use_async<EventDetail>((signal) => api.get<EventDetail>(`/events/${event_id}`, undefined, signal), [event_id]);
  const toast = use_toast();
  const confirm = use_confirm();
  const trip = use_trip();
  const [busy, set_busy] = useState<'rsvp' | 'favorite' | null>(null);
  const [rating, set_rating] = useState(0);
  const [comment, set_comment] = useState('');
  const [posting, set_posting] = useState(false);

  const event: EventView | undefined = state.data?.event;

  const run = async (kind: 'rsvp' | 'favorite', action: () => Promise<string | void>) => {
    if (busy) return;
    set_busy(kind);
    try {
      const message = await action();
      if (message) toast.success(message);
      state.reload();
      on_changed();
    } catch (caught) {
      toast.error(error_message(caught));
      state.reload();
    } finally {
      set_busy(null);
    }
  };

  const join = () =>
    run('rsvp', async () => {
      const result = await api.post<{ status: 'going' | 'waitlisted' }>(`/events/${event_id}/rsvp`);
      return result.status === 'going' ? 'You are going.' : 'You are on the waitlist.';
    });

  const leave = async () => {
    const ok = await confirm({
      title: event?.my_rsvp?.status === 'waitlisted' ? 'Leave the waitlist?' : 'Cancel your spot?',
      body: 'Your spot goes to the next person on the waitlist.',
      confirm_label: 'Cancel spot',
      danger: true,
    });
    if (!ok) return;
    await run('rsvp', async () => {
      await api.del(`/events/${event_id}/rsvp`);
      return 'Your spot was cancelled.';
    });
  };

  const toggle_favorite = () =>
    run('favorite', async () => {
      if (event?.is_favorite) {
        await api.del(`/events/${event_id}/favorite`);
        return 'Removed from saved.';
      }
      await api.put(`/events/${event_id}/favorite`);
      return 'Saved. You will hear about changes.';
    });

  const share = async () => {
    const url = share_url(event_id);
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied.');
    } catch {
      toast.info(`Copy this link: ${url}`);
    }
  };

  const add_to_trip = () => {
    if (trip.ids.includes(event_id)) {
      trip.remove(event_id);
      toast.info('Removed from your trip.');
    } else if (trip.add(event_id)) toast.success('Added to your trip.');
    else toast.error(`A trip holds up to ${trip.max} events.`);
  };

  const post_review = async () => {
    if (rating < 1) {
      toast.error('Choose a star rating first.');
      return;
    }
    set_posting(true);
    try {
      await api.post(`/events/${event_id}/reviews`, { rating, comment });
      toast.success('Review posted.');
      set_rating(0);
      set_comment('');
      state.reload();
      on_changed();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_posting(false);
    }
  };

  const can_join = event && event.status === 'published' && (event.phase === 'upcoming' || event.phase === 'ongoing');

  return (
    <div className="details" style={event ? line_style(event.category.id) : undefined}>
      <div className="details_bar">
        <span className="sheet_grip" aria-hidden="true" />
        <IconButton icon="close" label="Close details" onClick={on_close} />
      </div>

      {state.loading && !event ? (
        <div className="details_body">
          <SkeletonRows count={4} height="3rem" />
        </div>
      ) : state.error && !event ? (
        <div className="details_body">
          <ErrorState error={state.error} on_retry={state.reload} title="Could not load this event" />
        </div>
      ) : event ? (
        <div className="details_body">
          {event.image_url ? <img className="details_image" src={event.image_url} alt="" loading="lazy" /> : null}
          <div className="row">
            <span className="badge badge_line">{event.category.name}</span>
            <span className={`badge ${event.phase === 'ongoing' ? 'badge_success' : event.phase === 'upcoming' ? 'badge_info' : 'badge_error'}`}>{PHASE_LABEL[event.phase]}</span>
          </div>
          <h2 className="details_title">{event.title}</h2>
          <dl className="facts">
            <dt>When</dt>
            <dd>{format_when(event.start_at, event.end_at)}</dd>
            <dt>Where</dt>
            <dd>
              {event.venue_name}
              <br />
              <span className="muted">{event.address}</span>
            </dd>
            <dt>Price</dt>
            <dd>{format_money(event.price)}</dd>
            <dt>Spots</dt>
            <dd>
              {event.capacity === null ? 'Open attendance' : event.is_full ? `Full (${event.going_count} going)` : `${event.spots_left} left of ${event.capacity}`}
              {event.waitlist_count > 0 ? <span className="muted">, {event.waitlist_count} waiting</span> : null}
            </dd>
            <dt>Rating</dt>
            <dd>{event.rating_avg !== null ? <Stars value={event.rating_avg} label={`Rated ${event.rating_avg.toFixed(1)} of 5 from ${event.rating_count} reviews`} /> : 'No reviews yet'}</dd>
            <dt>Host</dt>
            <dd>
              {event.organizer_name}
              <br />
              <span className="muted">{event.contact}</span>
            </dd>
          </dl>
          {event.description ? <p className="details_text">{event.description}</p> : null}
          {event.tags.length > 0 ? (
            <ul className="tag_list" aria-label="Tags">
              {event.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          ) : null}

          {event.my_rsvp ? (
            <p className="rsvp_note" role="status">
              <Icon name="check" />
              {event.my_rsvp.status === 'going' ? 'You are going.' : `You are number ${event.my_rsvp.waitlist_position} on the waitlist.`}
            </p>
          ) : null}

          <div className="row details_actions">
            {event.my_rsvp ? (
              <Button variant="danger" loading={busy === 'rsvp'} onClick={leave}>
                {event.my_rsvp.status === 'going' ? 'Cancel my spot' : 'Leave waitlist'}
              </Button>
            ) : (
              <Button variant="primary" loading={busy === 'rsvp'} disabled={!can_join} onClick={join}>
                {event.is_full ? 'Join waitlist' : 'Join event'}
              </Button>
            )}
            <Button icon="heart" loading={busy === 'favorite'} aria-pressed={event.is_favorite} onClick={toggle_favorite}>
              {event.is_favorite ? 'Saved' : 'Save'}
            </Button>
            <Button icon="route" onClick={add_to_trip} aria-pressed={trip.ids.includes(event_id)} disabled={!can_join}>
              {trip.ids.includes(event_id) ? 'In trip' : 'Add to trip'}
            </Button>
            <IconButton icon="share" label="Copy share link" onClick={share} />
          </div>

          <RoutesSection event={event} mode={mode} on_mode={on_mode} on_routes={on_routes} on_pick_start={on_pick_start} />

          <section aria-label="Reviews" className="reviews">
            <h3>Reviews</h3>
            {state.data?.can_review ? (
              <div className="stack review_form">
                <RatingInput value={rating} on_change={set_rating} />
                <TextAreaField label="Your review (optional)" value={comment} maxLength={1000} onChange={(e) => set_comment(e.target.value)} />
                <Button variant="primary" loading={posting} onClick={post_review}>
                  Post review
                </Button>
              </div>
            ) : null}
            {state.data?.my_review?.is_hidden ? <p className="muted">Your review was hidden by a moderator.</p> : null}
            {state.data && state.data.reviews.length > 0 ? (
              <ul className="review_list">
                {state.data.reviews.map((review) => (
                  <li key={review.id}>
                    <div className="row">
                      <strong>{review.is_mine ? 'You' : review.user_name}</strong>
                      <Stars value={review.rating} label={`${review.rating} out of 5`} />
                      <span className="muted">{format_datetime(review.created_at)}</span>
                    </div>
                    {review.comment ? <p>{review.comment}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No reviews yet. People who attended can review after the event ends.</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
