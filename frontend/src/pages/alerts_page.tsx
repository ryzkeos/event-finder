import { useState } from 'react';
import { style_text } from '../lib/text_style';
import { Link } from 'react-router-dom';
import { api, error_message } from '../api/client';
import type { AppNotification } from '../api/types';
import { use_async } from '../api/use_async';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/icon';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_relative, NOTIFICATION_LABEL } from '../lib/format';
import { use_toast } from '../state/toast';
import { use_unread } from '../state/unread';

export function AlertsPage() {
  const state = use_async<{ items: AppNotification[]; unread_count: number }>((signal) => api.get('/me/notifications', undefined, signal), []);
  const unread = use_unread();
  const toast = use_toast();
  const [busy, set_busy] = useState(false);

  const mark_all = async () => {
    set_busy(true);
    try {
      await api.post('/me/notifications/read_all');
      state.reload();
      unread.refresh();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_busy(false);
    }
  };

  const mark_one = async (item: AppNotification) => {
    if (item.read) return;
    try {
      await api.post(`/me/notifications/${item.id}/read`);
      state.set_data((previous) => (previous ? { ...previous, items: previous.items.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)) } : previous));
      unread.refresh();
    } catch {
      return;
    }
  };

  const items = state.data?.items ?? [];

  return (
    <div className="page page_narrow_ish">
      <div className="page_head">
        <h1>Alerts</h1>
        <Button icon="check" loading={busy} disabled={!state.data || state.data.unread_count === 0} onClick={mark_all}>
          Mark All Read
        </Button>
      </div>
      {state.loading && !state.data ? (
        <SkeletonRows count={4} height="4rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : items.length === 0 ? (
        <EmptyState icon="bell" title="No Alerts Yet" body="You Will See Reminders, Waitlist Updates and Changes to Events You Saved or Joined." />
      ) : (
        <ul className="alert_list">
          {items.map((item) => (
            <li key={item.id} className={item.read ? 'alert_item' : 'alert_item alert_unread'}>
              <span className="alert_icon" aria-hidden="true">
                <Icon name="bell" />
              </span>
              <div className="alert_body">
                <div className="alert_meta">
                  <span className="alert_type">{NOTIFICATION_LABEL[item.type] ?? 'Update'}</span>
                  <span className="alert_time">{format_relative(item.created_at)}</span>
                </div>
                <p className="alert_text">{style_text(item.body)}</p>
              </div>
              {item.event_id || !item.read ? (
                <div className="alert_actions">
                  {item.event_id ? (
                    <Link to={`/events/${item.event_id}`} className="btn btn_small" onClick={() => mark_one(item)}>
                      View Event
                    </Link>
                  ) : null}
                  {!item.read ? (
                    <Button small variant="quiet" onClick={() => mark_one(item)}>
                      Mark Read
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
