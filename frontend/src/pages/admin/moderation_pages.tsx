import { useState } from 'react';
import { Marquee } from '../../components/ui/marquee';
import { Link } from 'react-router-dom';
import { api, error_message } from '../../api/client';
import type { AdminReview, AuditItem, Paged, User, VerifyResult } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button } from '../../components/ui/button';
import { PickButton } from '../../components/ui/pick_button';
import { Icon } from '../../components/ui/icon';
import { use_confirm } from '../../components/ui/modal';
import { EmptyState, ErrorState, Pagination, SkeletonRows, Stars } from '../../components/ui/states';
import { format_datetime } from '../../lib/format';
import { use_auth } from '../../state/auth';
import { use_toast } from '../../state/toast';

const PAGE_SIZE = 15;

export function ReviewsPage() {
  const toast = use_toast();
  const [hidden, set_hidden] = useState('');
  const [page, set_page] = useState(1);
  const [busy_id, set_busy_id] = useState<number | null>(null);
  const state = use_async<Paged<AdminReview>>((signal) => api.get<Paged<AdminReview>>('/admin/reviews', { hidden: hidden || undefined, page, page_size: PAGE_SIZE }, signal), [hidden, page]);

  const toggle = async (review: AdminReview) => {
    set_busy_id(review.id);
    try {
      await api.patch(`/admin/reviews/${review.id}`, { is_hidden: !review.is_hidden });
      toast.success(review.is_hidden ? 'Review Is Visible Again.' : 'Review Hidden From the App.');
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_busy_id(null);
    }
  };

  const items = state.data?.items ?? [];
  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Reviews</h1>
        <div className="page_actions">
          <PickButton
            label="Show Reviews"
            value={hidden}
            on_change={(value) => {
              set_hidden(value);
              set_page(1);
            }}
            options={[
              { value: '', label: 'All Reviews' },
              { value: 'false', label: 'Visible' },
              { value: 'true', label: 'Hidden' },
            ]}
          />
        </div>
      </div>
      {state.loading && !state.data ? (
        <SkeletonRows count={4} height="3.5rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : items.length === 0 ? (
        <EmptyState icon="star" title="No Reviews Here" body="Reviews Appear After Attendees Rate an Event That Has Ended." />
      ) : (
        <>
          <div className="table_wrap">
            <table className="table table_nowrap">
              <thead>
                <tr>
                  <th className="col_center">Event</th>
                  <th className="col_center">Author</th>
                  <th className="col_center cell_rating">Rating</th>
                  <th className="col_left">Comment</th>
                  <th className="col_center">Posted</th>
                  <th className="col_actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((review) => (
                  <tr key={review.id}>
                    <td className="cell_truncate col_center" title={review.event_title}><Marquee><Link to={`/admin/events/${review.event_id}`}>{review.event_title}</Link></Marquee></td>
                    <td className="col_center">{review.user_name}</td>
                    <td className="col_center cell_rating">
                      <Stars value={review.rating} label={`${review.rating} of 5`} />
                    </td>
                    <td className="cell_truncate cell_comment col_left" title={review.comment}><Marquee>{review.comment || <span className="muted">No Comment</span>}
                      {review.is_hidden ? <span className="badge badge_error"> Hidden</span> : null}</Marquee></td>
                    <td className="col_center">{format_datetime(review.created_at)}</td>
                    <td className="col_actions">
                      <Button small loading={busy_id === review.id} onClick={() => toggle(review)}>
                        {review.is_hidden ? 'Show' : 'Hide'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} page_size={PAGE_SIZE} total={state.data?.total ?? 0} on_page={set_page} />
        </>
      )}
    </div>
  );
}

export function UsersPage() {
  const state = use_async<User[]>(async (signal) => (await api.get<{ users: User[] }>('/admin/users', undefined, signal)).users, []);
  const { user: me } = use_auth();
  const toast = use_toast();
  const confirm = use_confirm();
  const [busy_id, set_busy_id] = useState<number | null>(null);

  const change = async (target: User, role: 'admin' | 'user') => {
    const ok = await confirm({
      title: role === 'admin' ? `Make ${target.name} an Admin?` : `Remove Admin Rights From ${target.name}?`,
      body: role === 'admin' ? 'Admins Can Manage Events, the Graph and Users.' : 'They Keep Their Account but Lose Access to Admin Pages.',
      confirm_label: role === 'admin' ? 'Make Admin' : 'Remove Admin',
      danger: role === 'user',
    });
    if (!ok) return;
    set_busy_id(target.id);
    try {
      await api.patch(`/admin/users/${target.id}/role`, { role });
      toast.success(role === 'admin' ? `${target.name} is now an admin.` : `${target.name} is now a regular user.`);
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_busy_id(null);
    }
  };

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Users</h1>
      </div>
      {state.loading && !state.data ? (
        <SkeletonRows count={4} height="3rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : (
        <div className="table_wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th className="col_center">Role</th>
                <th className="col_actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(state.data ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="cell_truncate" title={item.name}><Marquee>{item.name}</Marquee></td>
                  <td className="cell_truncate" title={item.email}><Marquee>{item.email}</Marquee></td>
                  <td className="col_center">
                    <span className={`badge ${item.role === 'admin' ? 'badge_info' : ''}`}>{item.role === 'admin' ? 'Admin' : 'User'}</span>
                  </td>
                  <td className="col_actions">
                    {item.id === me?.id ? (
                      <span className="muted">You</span>
                    ) : item.role === 'user' ? (
                      <Button small loading={busy_id === item.id} onClick={() => change(item, 'admin')}>
                        Make Admin
                      </Button>
                    ) : (
                      <Button small variant="danger" loading={busy_id === item.id} onClick={() => change(item, 'user')}>
                        Remove Admin
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AuditPage() {
  const [page, set_page] = useState(1);
  const [target, set_target] = useState('');
  const state = use_async<Paged<AuditItem>>((signal) => api.get<Paged<AuditItem>>('/admin/audit_log', { target_type: target || undefined, page, page_size: PAGE_SIZE }, signal), [page, target]);
  const items = state.data?.items ?? [];
  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Audit Log</h1>
        <div className="page_actions">
          <PickButton
            label="Filter by Target"
            value={target}
            on_change={(value) => {
              set_target(value);
              set_page(1);
            }}
            options={[
              { value: '', label: 'Everything' },
              { value: 'event', label: 'Events' },
              { value: 'node', label: 'Graph Places' },
              { value: 'edge', label: 'Graph Roads' },
              { value: 'traffic_rule', label: 'Traffic Rules' },
              { value: 'category', label: 'Categories' },
              { value: 'review', label: 'Reviews' },
              { value: 'user', label: 'Users' },
            ]}
          />
        </div>
      </div>
      {state.loading && !state.data ? (
        <SkeletonRows count={6} height="2.6rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : items.length === 0 ? (
        <EmptyState icon="history" title="No Log Entries" body="Admin Changes Are Recorded Here." />
      ) : (
        <>
          <div className="table_wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th className="col_center">Who</th>
                  <th>Action</th>
                  <th className="col_center">Target</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{format_datetime(item.created_at)}</td>
                    <td className="col_center">{item.actor_name ?? 'Unknown'}</td>
                    <td>{item.action.replace(/[._]/g, ' ')}</td>
                    <td className="col_center">
                      {item.target_type}
                      {item.target_id !== null ? ` #${item.target_id}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} page_size={PAGE_SIZE} total={state.data?.total ?? 0} on_page={set_page} />
        </>
      )}
    </div>
  );
}

const REASON: Record<string, string> = { no_edges: 'has no roads', all_edges_blocked: 'all its roads are closed' };

export function GraphCheckPage() {
  const state = use_async<VerifyResult>((signal) => api.get<VerifyResult>('/admin/graph/verify', undefined, signal), []);
  if (state.loading && !state.data) return <SkeletonRows count={4} height="4rem" />;
  if (state.error || !state.data) return <ErrorState error={state.error} on_retry={state.reload} title="Could Not Check the Graph" />;
  const data = state.data;
  const stats = data.stats;
  const problems = data.isolated_nodes.length + data.unreachable_events.length + data.weight_issues.length;

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Graph Check</h1>
        <div className="page_actions">
          <Button icon="refresh" loading={state.loading} onClick={state.reload}>
            Check Again
          </Button>
        </div>
      </div>
      <p className={`leave_by${problems > 0 ? ' leave_by_late' : ''}`} role="status">
        <Icon name={problems > 0 ? 'alert' : 'check'} />
        <span>{problems > 0 ? `${problems} thing${problems === 1 ? '' : 's'} to fix before every event is reachable.` : 'The Graph Looks Healthy. Every Event Can Be Reached.'}</span>
      </p>

      <div className="stat_grid">
        <div className="stat"><span className="stat_value">{stats.node_count}</span><span className="stat_label">Places</span></div>
        <div className="stat"><span className="stat_value">{stats.edge_count}</span><span className="stat_label">Roads</span></div>
        <div className="stat"><span className="stat_value">{stats.blocked_edge_count}</span><span className="stat_label">Closed Roads</span></div>
        <div className="stat"><span className="stat_value">{stats.one_way_edge_count}</span><span className="stat_label">One-Way Roads</span></div>
        <div className="stat"><span className="stat_value">{stats.component_count}</span><span className="stat_label">Connected Areas</span><span className="muted">Largest Has {stats.largest_component_size} Places</span></div>
      </div>

      {data.isolated_nodes.length > 0 ? (
        <section className="stack" aria-label="Isolated Places">
          <h2>Places Nobody Can Reach</h2>
          <ul className="plain_list">
            {data.isolated_nodes.map((item) => (
              <li key={item.node_id}>
                <strong>{item.name}</strong> {REASON[item.reason]}.
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.unreachable_events.length > 0 ? (
        <section className="stack" aria-label="Unreachable Events">
          <h2>Events Without a Route</h2>
          <ul className="plain_list">
            {data.unreachable_events.map((item) => (
              <li key={item.event_id}>
                <Link to={`/admin/events/${item.event_id}`}>{item.title}</Link> Is Not Connected to the Main Road Network.
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.weight_issues.length > 0 ? (
        <section className="stack" aria-label="Weight Problems">
          <h2>Roads With Missing or Negative Values</h2>
          <ul className="plain_list">
            {data.weight_issues.map((item, index) => (
              <li key={index}>
                Road #{item.edge_id}: {item.field.replace(/_/g, ' ')} Is {item.problem}.
              </li>
            ))}
          </ul>
          <Link to="/admin/graph" className="btn">
            Open the Graph Editor
          </Link>
        </section>
      ) : null}
    </div>
  );
}
