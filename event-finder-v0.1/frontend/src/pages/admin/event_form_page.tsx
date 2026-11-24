import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, error_message, field_errors } from '../../api/client';
import { use_categories, use_graph } from '../../api/data';
import type { AdminEventDetail } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button } from '../../components/ui/button';
import { Switch, SelectField, TextAreaField, TextField } from '../../components/ui/fields';
import { use_confirm } from '../../components/ui/modal';
import { ErrorState, SkeletonRows } from '../../components/ui/states';
import { format_datetime, from_local_input, STATUS_LABEL, to_local_input } from '../../lib/format';
import { MapSurface } from '../../map/map_surface';
import { use_toast } from '../../state/toast';

interface Form {
  title: string;
  category_id: string;
  description: string;
  venue_name: string;
  address: string;
  node_id: number | null;
  lat: number | null;
  lng: number | null;
  start_at: string;
  end_at: string;
  is_free: boolean;
  price: string;
  capacity: string;
  image_url: string;
  organizer_name: string;
  contact: string;
  website_url: string;
  tags: string;
}

const BLANK: Form = {
  title: '',
  category_id: '',
  description: '',
  venue_name: '',
  address: '',
  node_id: null,
  lat: null,
  lng: null,
  start_at: '',
  end_at: '',
  is_free: true,
  price: '0',
  capacity: '',
  image_url: '',
  organizer_name: '',
  contact: '',
  website_url: '',
  tags: '',
};

function form_from(detail: AdminEventDetail): Form {
  const e = detail.event;
  return {
    title: e.title,
    category_id: String(e.category.id),
    description: e.description,
    venue_name: e.venue_name,
    address: e.address,
    node_id: e.node_id,
    lat: e.lat,
    lng: e.lng,
    start_at: to_local_input(e.start_at),
    end_at: to_local_input(e.end_at),
    is_free: e.is_free,
    price: String(e.price),
    capacity: e.capacity === null ? '' : String(e.capacity),
    image_url: e.image_url ?? '',
    organizer_name: e.organizer_name,
    contact: e.contact,
    website_url: e.website_url ?? '',
    tags: e.tags.join(', '),
  };
}

export function EventFormPage() {
  const params = useParams();
  const editing_id = params.id ? Number(params.id) : null;
  const navigate = useNavigate();
  const toast = use_toast();
  const confirm = use_confirm();
  const categories = use_categories();
  const graph = use_graph();
  const file_ref = useRef<HTMLInputElement>(null);

  const [form, set_form] = useState<Form>(BLANK);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState<'draft' | 'published' | 'save' | null>(null);
  const [uploading, set_uploading] = useState(false);
  const [snap_note, set_snap_note] = useState('');

  const detail = use_async<AdminEventDetail>((signal) => api.get<AdminEventDetail>(`/admin/events/${editing_id}`, undefined, signal), [editing_id], editing_id !== null);

  useEffect(() => {
    if (detail.data) set_form(form_from(detail.data));
    else if (editing_id === null) set_form(BLANK);
  }, [detail.data, editing_id]);

  const patch = (value: Partial<Form>) => set_form((current) => ({ ...current, ...value }));

  const pick_location = async (lat: number, lng: number) => {
    try {
      const result = await api.get<{ node: { id: number; name: string; lat: number; lng: number }; distance_m: number }>('/graph/snap', { lat, lng });
      patch({ node_id: result.node.id, lat: result.node.lat, lng: result.node.lng });
      set_snap_note(`Pinned to ${result.node.name}, ${Math.round(result.distance_m)} m from where you tapped.`);
      set_errors((current) => ({ ...current, node_id: '' }));
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  const upload = async (file: File) => {
    set_uploading(true);
    try {
      const data = new FormData();
      data.append('image', file);
      const result = await api.upload<{ image_url: string }>('/admin/uploads', data);
      patch({ image_url: result.image_url });
    } catch (caught) {
      toast.error(error_message(caught));
    } finally {
      set_uploading(false);
      if (file_ref.current) file_ref.current.value = '';
    }
  };

  const build_body = (): { body: Record<string, unknown>; problems: Record<string, string> } => {
    const problems: Record<string, string> = {};
    const start = from_local_input(form.start_at);
    const end = from_local_input(form.end_at);
    if (!form.title.trim() || form.title.trim().length < 3) problems.title = 'Enter a title of at least 3 characters.';
    if (!form.category_id) problems.category_id = 'Choose a category.';
    if (!form.venue_name.trim()) problems.venue_name = 'Enter the venue name.';
    if (form.node_id === null || form.lat === null || form.lng === null) problems.node_id = 'Tap the map to pin the venue.';
    if (!start) problems.start_at = 'Choose a start time.';
    if (!end) problems.end_at = 'Choose an end time.';
    else if (start && end <= start) problems.end_at = 'The end must be after the start.';
    const price = Number(form.price || 0);
    if (!Number.isFinite(price) || price < 0) problems.price = 'Enter a price of 0 or more.';
    if (!form.is_free && price === 0) problems.price = 'Enter a price, or mark the event as free.';
    const capacity = form.capacity.trim() === '' ? null : Number(form.capacity);
    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) problems.capacity = 'Use a whole number of 1 or more, or leave it empty.';
    const tags = form.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    return {
      problems,
      body: {
        title: form.title.trim(),
        description: form.description.trim(),
        category_id: Number(form.category_id),
        node_id: form.node_id ?? undefined,
        venue_name: form.venue_name.trim(),
        address: form.address.trim(),
        lat: form.lat,
        lng: form.lng,
        start_at: start,
        end_at: end,
        price: form.is_free ? 0 : price,
        is_free: form.is_free,
        capacity,
        image_url: form.image_url || null,
        organizer_name: form.organizer_name.trim(),
        contact: form.contact.trim(),
        website_url: form.website_url.trim() || null,
        tags,
      },
    };
  };

  const save = async (mode: 'draft' | 'published' | 'save', event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    const { body, problems } = build_body();
    set_errors(problems);
    if (Object.keys(problems).length > 0) {
      toast.error('Fix the highlighted fields and try again.');
      return;
    }
    set_saving(mode);
    try {
      if (editing_id === null) {
        const created = await api.post<{ event: { id: number } }>('/admin/events', { ...body, status: mode === 'published' ? 'published' : 'draft' });
        toast.success(mode === 'published' ? 'Event published.' : 'Draft saved.');
        navigate(`/admin/events/${created.event.id}`, { replace: true });
      } else {
        await api.patch(`/admin/events/${editing_id}`, body);
        toast.success('Changes saved. People who joined or saved this event were notified.');
        detail.reload();
      }
    } catch (caught) {
      const fields = field_errors(caught);
      if (Object.keys(fields).length > 0) {
        set_errors(fields);
        toast.error('Fix the highlighted fields and try again.');
      } else toast.error(error_message(caught));
    } finally {
      set_saving(null);
    }
  };

  const change_status = async (action: 'publish' | 'cancel') => {
    if (editing_id === null) return;
    const ok = await confirm({
      title: action === 'publish' ? 'Publish this event?' : 'Cancel this event?',
      body: action === 'publish' ? 'It becomes visible to everyone.' : 'People who joined or saved it will be notified.',
      confirm_label: action === 'publish' ? 'Publish' : 'Cancel event',
      danger: action === 'cancel',
    });
    if (!ok) return;
    try {
      await api.post(`/admin/events/${editing_id}/${action}`);
      toast.success(action === 'publish' ? 'Event published.' : 'Event cancelled.');
      detail.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  const remove = async () => {
    const ok = await confirm({ title: 'Delete this event?', body: 'It disappears from the app. This cannot be undone here.', confirm_label: 'Delete event', danger: true });
    if (!ok) return;
    try {
      await api.del(`/admin/events/${editing_id}`);
      toast.success('Event deleted.');
      navigate('/admin/events', { replace: true });
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  if (editing_id !== null && detail.loading && !detail.data) return <SkeletonRows count={5} height="4rem" />;
  if (editing_id !== null && detail.error && !detail.data) return <ErrorState error={detail.error} on_retry={detail.reload} title="Could not load this event" />;

  const event = detail.data?.event;
  const pin = form.lat !== null && form.lng !== null ? { lat: form.lat, lng: form.lng, label: 'Venue' } : null;

  return (
    <form className="admin_section stack" onSubmit={(e) => save(editing_id === null ? 'draft' : 'save', e)} noValidate>
      <div className="page_head">
        <h1>{editing_id === null ? 'New event' : 'Edit event'}</h1>
        {event ? <span className={`badge ${event.status === 'published' ? 'badge_success' : event.status === 'cancelled' ? 'badge_error' : ''}`}>{STATUS_LABEL[event.status]}</span> : null}
        <Link to="/admin/events" className="btn btn_quiet">
          Back to events
        </Link>
      </div>

      <div className="form_grid">
        <div className="stack">
          <TextField label="Title" value={form.title} maxLength={120} onChange={(e) => patch({ title: e.target.value })} error={errors.title} />
          <SelectField label="Category" value={form.category_id} onChange={(e) => patch({ category_id: e.target.value })} error={errors.category_id}>
            <option value="">Choose a category</option>
            {(categories.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
          <TextAreaField label="Description" rows={5} value={form.description} maxLength={5000} onChange={(e) => patch({ description: e.target.value })} error={errors.description} />
          <div className="grid_2">
            <TextField label="Starts" type="datetime-local" value={form.start_at} onChange={(e) => patch({ start_at: e.target.value })} error={errors.start_at} />
            <TextField label="Ends" type="datetime-local" value={form.end_at} onChange={(e) => patch({ end_at: e.target.value })} error={errors.end_at} />
          </div>
          <Switch label="Free event" checked={form.is_free} onChange={(e) => patch({ is_free: e.target.checked, price: e.target.checked ? '0' : form.price })} />
          <div className="grid_2">
            {!form.is_free ? <TextField label="Price (PHP)" type="number" min={0} step="1" inputMode="decimal" value={form.price} onChange={(e) => patch({ price: e.target.value })} error={errors.price} /> : null}
            <TextField label="Capacity" type="number" min={1} inputMode="numeric" value={form.capacity} onChange={(e) => patch({ capacity: e.target.value })} error={errors.capacity} hint="Leave empty for open attendance." />
          </div>
          <TextField label="Tags" value={form.tags} onChange={(e) => patch({ tags: e.target.value })} hint="Separate with commas." error={errors.tags} />
        </div>

        <div className="stack">
          <TextField label="Venue name" value={form.venue_name} maxLength={120} onChange={(e) => patch({ venue_name: e.target.value })} error={errors.venue_name} />
          <TextField label="Address" value={form.address} maxLength={200} onChange={(e) => patch({ address: e.target.value })} error={errors.address} />
          <p className="muted">Tap the map to pin the venue. The pin snaps to the nearest place on the road network so routes can reach it.</p>
          <div className="picker_map picker_map_tall">
            {graph.data ? <MapSurface graph={graph.data} label="Venue location" overlay pin_marker={pin} on_map_click={pick_location} /> : <SkeletonRows count={1} height="100%" />}
          </div>
          {snap_note ? (
            <p className="muted" role="status">
              {snap_note}
            </p>
          ) : null}
          {errors.node_id ? (
            <p className="field_error" role="alert">
              {errors.node_id}
            </p>
          ) : null}

          <div className="image_row">
            {form.image_url ? <img src={form.image_url} alt="" className="image_preview" /> : null}
            <input ref={file_ref} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr_only" id="event_image" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <Button icon="upload" loading={uploading} onClick={() => file_ref.current?.click()}>
              {form.image_url ? 'Replace image' : 'Upload image'}
            </Button>
            {form.image_url ? (
              <Button variant="quiet" onClick={() => patch({ image_url: '' })}>
                Remove image
              </Button>
            ) : null}
          </div>
          <TextField label="Organizer" value={form.organizer_name} maxLength={120} onChange={(e) => patch({ organizer_name: e.target.value })} error={errors.organizer_name} />
          <TextField label="Contact" value={form.contact} maxLength={200} onChange={(e) => patch({ contact: e.target.value })} error={errors.contact} />
          <TextField label="Website" type="url" value={form.website_url} onChange={(e) => patch({ website_url: e.target.value })} error={errors.website_url} />
        </div>
      </div>

      <div className="row form_actions">
        {editing_id === null ? (
          <>
            <Button type="submit" loading={saving === 'draft'}>
              Save as draft
            </Button>
            <Button variant="primary" loading={saving === 'published'} onClick={() => save('published')}>
              Publish
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" type="submit" loading={saving === 'save'}>
              Save changes
            </Button>
            {event?.status !== 'published' && event?.status !== 'cancelled' ? <Button onClick={() => change_status('publish')}>Publish</Button> : null}
            {event?.status === 'published' ? <Button onClick={() => change_status('cancel')}>Cancel event</Button> : null}
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          </>
        )}
      </div>

      {detail.data ? (
        <>
          <section className="stack" aria-label="Sign ups">
            <h2>Sign ups ({detail.data.rsvps.length})</h2>
            {detail.data.rsvps.length === 0 ? (
              <p className="muted">Nobody has joined yet.</p>
            ) : (
              <div className="table_wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.rsvps.map((row) => (
                      <tr key={row.id}>
                        <td className="cell_truncate" title={row.user_name}>{row.user_name}</td>
                        <td className="cell_truncate" title={row.user_email}>{row.user_email}</td>
                        <td>{row.status === 'going' ? 'Going' : 'Waitlisted'}</td>
                        <td>{format_datetime(row.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </form>
  );
}
