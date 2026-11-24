import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Dashboard } from '../../api/types';
import { use_async } from '../../api/use_async';
import { ErrorState, SkeletonRows, Stars } from '../../components/ui/states';
import { line_color } from '../../lib/category_color';
import { format_datetime } from '../../lib/format';

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="stat">
      <span className="stat_value">{value}</span>
      <span className="stat_label">{label}</span>
      {note ? <span className="muted">{note}</span> : null}
    </div>
  );
}

export function DashboardPage() {
  const state = use_async<Dashboard>((signal) => api.get<Dashboard>('/admin/dashboard', undefined, signal), []);
  if (state.loading && !state.data) return <SkeletonRows count={4} height="5rem" />;
  if (state.error || !state.data) return <ErrorState error={state.error} on_retry={state.reload} title="Could not load the dashboard" />;
  const data = state.data;
  const max_category = Math.max(1, ...data.per_category.map((item) => item.event_count));

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Dashboard</h1>
        <Link to="/admin/events/new" className="btn btn_primary">
          New event
        </Link>
      </div>
      <div className="stat_grid">
        <Stat label="Events" value={data.events.total} note={`${data.events.draft} ${data.events.draft === 1 ? 'draft' : 'drafts'}`} />
        <Stat label="Upcoming" value={data.events.upcoming} />
        <Stat label="Happening now" value={data.events.ongoing} />
        <Stat label="Ended" value={data.events.ended} />
        <Stat label="Users" value={data.users.total} note={`${data.users.admins} ${data.users.admins === 1 ? 'admin' : 'admins'}`} />
        <Stat label="Reviews" value={data.reviews.total} note={`${data.reviews.hidden} hidden`} />
      </div>

      <section className="stack" aria-label="Events per category">
        <h2>Events per category</h2>
        <ul className="bar_list">
          {data.per_category.map((item) => (
            <li key={item.category_id}>
              <span>{item.name}</span>
              <span className="bar_track" aria-hidden="true">
                <span className="bar_fill" style={{ width: `${(item.event_count / max_category) * 100}%`, background: line_color(item.category_id) }} />
              </span>
              <strong>{item.event_count}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-label="Attendance">
        <h2>Attendance and ratings</h2>
        {data.per_event.length === 0 ? (
          <p className="muted">No published events yet.</p>
        ) : (
          <div className="table_wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Starts</th>
                  <th className="num">Going</th>
                  <th className="num">Capacity</th>
                  <th className="num">Waitlist</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {data.per_event.map((row) => (
                  <tr key={row.event_id}>
                    <td className="cell_truncate" title={row.title}>
                      <Link to={`/admin/events/${row.event_id}`}>{row.title}</Link>
                    </td>
                    <td>{format_datetime(row.start_at)}</td>
                    <td className="num">{row.going_count}</td>
                    <td className="num">{row.capacity ?? 'Open'}</td>
                    <td className="num">{row.waitlist_count}</td>
                    <td>{row.rating_avg !== null ? <Stars value={row.rating_avg} label={`${row.rating_avg} of 5 from ${row.rating_count}`} /> : 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
