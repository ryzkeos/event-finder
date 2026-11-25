import { useState } from 'react';
import { Marquee } from '../../components/ui/marquee';
import { style_text } from '../../lib/text_style';
import { Link } from 'react-router-dom';
import { api, download_csv, error_message } from '../../api/client';
import type { BulkResult, EventView, Paged } from '../../api/types';
import { use_async, use_debounced } from '../../api/use_async';
import { Button } from '../../components/ui/button';
import { CheckBox, SelectField } from '../../components/ui/fields';
import { Icon } from '../../components/ui/icon';
import { use_confirm } from '../../components/ui/modal';
import { EmptyState, ErrorState, Pagination, SkeletonRows } from '../../components/ui/states';
import { format_datetime, format_money, STATUS_LABEL, PHASE_LABEL } from '../../lib/format';
import { use_toast } from '../../state/toast';
import { use_categories } from '../../api/data';

type SortKey = 'start_at' | 'title' | 'status' | 'price' | 'going_count' | 'rating_avg';
const PAGE_SIZE = 15;

const STATUS_BADGE = { draft: '', published: 'badge_success', cancelled: 'badge_error' } as const;

export function EventsPage() {
  const toast = use_toast();
  const confirm = use_confirm();
  const categories = use_categories();
  const [q, set_q] = useState('');
  const [status, set_status] = useState('');
  const [phase, set_phase] = useState('');
  const [category, set_category] = useState('');
  const [sort, set_sort] = useState<SortKey>('start_at');
  const [dir, set_dir] = useState<'asc' | 'desc'>('desc');
  const [page, set_page] = useState(1);
  const [selected, set_selected] = useState<number[]>([]);
  const [busy, set_busy] = useState(false);
  const debounced_q = use_debounced(q, 300);

  const params = { q: debounced_q || undefined, status: status || undefined, phase: phase || undefined, category_ids: category || undefined, sort, dir };
  const key = JSON.stringify(params);
  const state = use_async<Paged<EventView>>((signal) => api.get<Paged<EventView>>('/admin/events', { ...params, page, page_size: PAGE_SIZE }, signal), [key, page]);

  const items = state.data?.items ?? [];
  const all_selected = items.length > 0 && items.every((item) => selected.includes(item.id));

  const toggle_sort = (next: SortKey) => {
    if (sort === next) set_dir(dir === 'asc' ? 'desc' : 'asc');
    else {
      set_sort(next);
      set_dir('asc');
    }
    set_page(1);
  };

  const filter = (setter: (value: string) => void) => (event: React.ChangeEvent<HTMLSelectElement>) => {
    setter(event.target.value);
    set_page(1);
  };

  const bulk = async (action: 'publish' | 'cancel' | 'delete') => {
    if (selected.length === 0) return;
    const ok = await confirm({
      title: `${action === 'publish' ? 'Publish' : action === 'cancel' ? 'Cancel' : 'Delete'} ${selected.length} event${selected.length === 1 ? '' : 's'}?`,
      body: action === 'cancel' ? 'People Who Joined or Saved These Events Will Be Notified.' : action === 'delete' ? 'Deleted Events Disappear From the App.' : 'Published Events Become Visible to Everyone.',
      confirm_label: action === 'publish' ? 'Publish' : action === 'cancel' ? 'Cancel Events' : 'Delete Events',
      danger: action !== 'publish',
    });
    if (!ok) return;
    set_busy(true);
    try {
      const result = await api.post<BulkResult>('/admin/events/bulk', { action, ids: selected });
      if (result.failed > 0) {
        const first = result.results.find((item) => !item.ok);
        toast.error(style_text(`${result.succeeded} done, ${result.failed} failed. ${first?.error?.message ?? ''}`));
      } else toast.success(`${result.succeeded} ${result.succeeded === 1 ? 'Event' : 'Events'} Updated`);
      set_selected([]);
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_busy(false);
    }
  };

  const export_csv = async () => {
    try {
      await download_csv('/admin/export/events.csv', params);
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  const Head = ({ id, label, num, left }: { id: SortKey; label: string; num?: boolean; left?: boolean }) => (
    <th className={num ? 'num' : left ? 'col_left' : undefined} aria-sort={sort === id ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="sort_btn" onClick={() => toggle_sort(id)}>
        {label}
        {sort === id ? <Icon name={dir === 'asc' ? 'arrow_up' : 'arrow_down'} size={14} /> : null}
      </button>
    </th>
  );

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Events</h1>
        <div className="page_actions">
          <Button icon="download" onClick={export_csv}>
            Export CSV
          </Button>
          <Link to="/admin/events/new" className="btn btn_primary">
            New Event
          </Link>
        </div>
      </div>

      <div className="filter_bar">
        <div className="field">
          <input id="admin_q" type="search" placeholder=" " value={q} onChange={(event) => { set_q(event.target.value); set_page(1); }} />
          <label htmlFor="admin_q">Search Events</label>
        </div>
        <SelectField label="Status" value={status} onChange={filter(set_status)}>
          <option value="">All</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="cancelled">Cancelled</option>
        </SelectField>
        <SelectField label="Timing" value={phase} onChange={filter(set_phase)}>
          <option value="">All</option>
          <option value="upcoming">Upcoming</option>
          <option value="ongoing">Happening Now</option>
          <option value="ended">Ended</option>
        </SelectField>
        <SelectField label="Category" value={category} onChange={filter(set_category)}>
          <option value="">All</option>
          {(categories.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
      </div>

      {selected.length > 0 ? (
        <div className="bulk_bar" role="region" aria-label="Bulk Actions">
          <strong className="bulk_count">{selected.length} Selected</strong>
          <Button small loading={busy} onClick={() => bulk('publish')}>
            Publish
          </Button>
          <Button small loading={busy} onClick={() => bulk('cancel')}>
            Cancel
          </Button>
          <Button small variant="danger" loading={busy} onClick={() => bulk('delete')}>
            Delete
          </Button>
          <Button small variant="quiet" onClick={() => set_selected([])}>
            Clear
          </Button>
        </div>
      ) : null}

      {state.loading && !state.data ? (
        <SkeletonRows count={6} height="3rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} title="Could Not Load Events" />
      ) : items.length === 0 ? (
        <EmptyState icon="calendar" title="No Events Found" body="Change the Filters or Create a New Event." action={<Link to="/admin/events/new" className="btn btn_primary">New Event</Link>} />
      ) : (
        <>
          <div className="table_wrap" aria-busy={state.loading}>
            <table className="table">
              <thead>
                <tr>
                  <th className="col_center">
                    <CheckBox
                      label={<span className="sr_only">Select All Events on This Page</span>}
                      checked={all_selected}
                      onChange={() => set_selected(all_selected ? selected.filter((id) => !items.some((item) => item.id === id)) : [...new Set([...selected, ...items.map((item) => item.id)])])}
                    />
                  </th>
                  <Head id="title" label="Title" left />
                  <Head id="start_at" label="Starts" />
                  <Head id="status" label="Status" />
                  <Head id="price" label="Price" num />
                  <Head id="going_count" label="Going" num />
                  <Head id="rating_avg" label="Rating" num />
                  <th className="col_actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="col_center">
                      <CheckBox
                        label={<span className="sr_only">Select {item.title}</span>}
                        checked={selected.includes(item.id)}
                        onChange={() => set_selected(selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected, item.id])}
                      />
                    </td>
                    <td className="cell_truncate col_left" title={item.title}>
                      <Marquee>
                        <Link to={`/admin/events/${item.id}`}>{item.title}</Link>
                        <span className="muted">{`, ${item.category.name}`}</span>
                      </Marquee>
                    </td>
                    <td>
                      <Marquee>
                        {format_datetime(item.start_at)}
                        <span className="muted">{`, ${PHASE_LABEL[item.phase]}`}</span>
                      </Marquee>
                    </td>
                    <td>
                      <span className={`badge ${STATUS_BADGE[item.status]}`}>{STATUS_LABEL[item.status]}</span>
                    </td>
                    <td className="num">{format_money(item.price)}</td>
                    <td className="num">
                      {item.going_count}
                      {item.capacity !== null ? ` / ${item.capacity}` : ''}
                    </td>
                    <td className="num">{item.rating_avg !== null ? item.rating_avg.toFixed(1) : 'None'}</td>
                    <td className="col_actions">
                      <Link to={`/admin/events/${item.id}`} className="icon_btn" aria-label={`Edit ${item.title}`}>
                        <Icon name="edit" />
                      </Link>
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

