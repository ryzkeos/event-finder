import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, error_message } from '../api/client';
import type { EventView, HistoryItem } from '../api/types';
import { use_async } from '../api/use_async';
import { Button } from '../components/ui/button';
import { TextAreaField } from '../components/ui/fields';
import { Modal } from '../components/ui/modal';
import { EmptyState, ErrorState, RatingInput, SkeletonRows, Stars } from '../components/ui/states';
import { line_style } from '../lib/category_color';
import { format_when, format_money } from '../lib/format';
import { use_toast } from '../state/toast';

type Tab = 'going' | 'saved' | 'history';
const TABS: { id: Tab; label: string; path: string }[] = [
  { id: 'going', label: 'Going', path: '/me/rsvps' },
  { id: 'saved', label: 'Saved', path: '/me/favorites' },
  { id: 'history', label: 'History', path: '/me/history' },
];

function PlanRow({ event, extra }: { event: EventView; extra?: React.ReactNode }) {
  return (
    <li className="plan_row" style={line_style(event.category.id)}>
      <span className="event_row_line" aria-hidden="true" />
      <div className="plan_body">
        <Link to={`/events/${event.id}`} className="plan_title">
          {event.title}
        </Link>
        <span className="muted">
          {event.venue_name}, {format_when(event.start_at, event.end_at)}
        </span>
        <span className="row">
          <span>{format_money(event.price)}</span>
          {event.my_rsvp ? <span className={`badge ${event.my_rsvp.status === 'going' ? 'badge_success' : 'badge_warning'}`}>{event.my_rsvp.status === 'going' ? 'Going' : `Waitlist #${event.my_rsvp.waitlist_position}`}</span> : null}
          {event.phase === 'cancelled' || event.status === 'cancelled' ? <span className="badge badge_error">Cancelled</span> : null}
        </span>
      </div>
      {extra}
    </li>
  );
}

export function PlansPage() {
  const [tab, set_tab] = useState<Tab>('going');
  const toast = use_toast();
  const current = TABS.find((item) => item.id === tab)!;
  const state = use_async<EventView[] | HistoryItem[]>(async (signal) => (await api.get<{ items: EventView[] }>(current.path, undefined, signal)).items, [tab]);
  const [reviewing, set_reviewing] = useState<HistoryItem | null>(null);
  const [rating, set_rating] = useState(0);
  const [comment, set_comment] = useState('');
  const [posting, set_posting] = useState(false);

  const post = async () => {
    if (!reviewing) return;
    if (rating < 1) {
      toast.error('Choose a star rating first.');
      return;
    }
    set_posting(true);
    try {
      await api.post(`/events/${reviewing.id}/reviews`, { rating, comment });
      toast.success('Review posted.');
      set_reviewing(null);
      set_rating(0);
      set_comment('');
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_posting(false);
    }
  };

  const items = state.data ?? [];

  return (
    <div className="page page_narrow_ish">
      <div className="page_head">
        <h1>My plans</h1>
      </div>
      <div className="tabs" role="tablist" aria-label="Plans">
        {TABS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => set_tab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="stack" style={{ marginTop: 'var(--space-4)' }}>
        {state.loading && !state.data ? (
          <SkeletonRows count={4} height="4.5rem" />
        ) : state.error ? (
          <ErrorState error={state.error} on_retry={state.reload} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={tab === 'saved' ? 'heart' : 'calendar'}
            title={tab === 'going' ? 'You have not joined any events' : tab === 'saved' ? 'No saved events' : 'No past events yet'}
            body={tab === 'history' ? 'Events you attended show up here, and you can review them.' : 'Find something on the map and tap Join or Save.'}
            action={
              <Link to="/" className="btn btn_primary">
                Explore events
              </Link>
            }
          />
        ) : (
          <ul className="plan_list">
            {items.map((item) => {
              const history = item as HistoryItem;
              return (
                <PlanRow
                  key={item.id}
                  event={item}
                  extra={
                    tab === 'history' ? (
                      history.my_review ? (
                        <span className="plan_side">
                          <Stars value={history.my_review.rating} label={`You rated ${history.my_review.rating} of 5`} />
                          {history.my_review.is_hidden ? <span className="muted">Hidden</span> : null}
                        </span>
                      ) : history.can_review ? (
                        <Button small onClick={() => set_reviewing(history)}>
                          Review
                        </Button>
                      ) : null
                    ) : null
                  }
                />
              );
            })}
          </ul>
        )}
      </div>

      <Modal
        open={reviewing !== null}
        title={reviewing ? `Review ${reviewing.title}` : 'Review'}
        on_close={() => set_reviewing(null)}
        footer={
          <>
            <Button onClick={() => set_reviewing(null)}>Cancel</Button>
            <Button variant="primary" loading={posting} onClick={post}>
              Post review
            </Button>
          </>
        }
      >
        <div className="stack">
          <RatingInput value={rating} on_change={set_rating} />
          <TextAreaField label="Your review (optional)" value={comment} maxLength={1000} onChange={(event) => set_comment(event.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
