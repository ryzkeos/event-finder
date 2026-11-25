import { useState } from 'react';
import { Marquee } from '../../components/ui/marquee';
import { api, error_message, field_errors } from '../../api/client';
import type { AdminCategory, TrafficRule } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button, IconButton } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/fields';
import { Modal, use_confirm } from '../../components/ui/modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/states';
import { line_color } from '../../lib/category_color';
import { use_toast } from '../../state/toast';

const hour_label = (hour: number) => `${String(hour % 24).padStart(2, '0')}:00`;

interface RuleDraft {
  id: number | null;
  day_type: 'weekday' | 'weekend';
  start_hour: string;
  end_hour: string;
  multiplier: string;
}

export function TrafficPage() {
  const state = use_async<TrafficRule[]>(async (signal) => (await api.get<{ rules: TrafficRule[] }>('/admin/traffic_rules', undefined, signal)).rules, []);
  const toast = use_toast();
  const confirm = use_confirm();
  const [draft, set_draft] = useState<RuleDraft | null>(null);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState(false);

  const open = (rule?: TrafficRule) => {
    set_errors({});
    set_draft(rule ? { id: rule.id, day_type: rule.day_type, start_hour: String(rule.start_hour), end_hour: String(rule.end_hour), multiplier: String(rule.multiplier) } : { id: null, day_type: 'weekday', start_hour: '7', end_hour: '9', multiplier: '1.5' });
  };

  const save = async () => {
    if (!draft) return;
    const start_hour = Number(draft.start_hour);
    const end_hour = Number(draft.end_hour);
    const multiplier = Number(draft.multiplier);
    const next: Record<string, string> = {};
    if (!Number.isInteger(start_hour) || start_hour < 0 || start_hour > 23) next.start_hour = 'Use a Whole Hour From 0 to 23.';
    if (!Number.isInteger(end_hour) || end_hour < 0 || end_hour > 24) next.end_hour = 'Use a Whole Hour From 0 to 24.';
    else if (end_hour === start_hour) next.end_hour = 'Must Differ From the Start Hour.';
    if (!Number.isFinite(multiplier) || multiplier < 0.1 || multiplier > 10) next.multiplier = 'Use a Number From 0.1 to 10.';
    set_errors(next);
    if (Object.keys(next).length > 0) return;
    set_saving(true);
    try {
      const body = { day_type: draft.day_type, start_hour, end_hour, multiplier };
      if (draft.id === null) await api.post('/admin/traffic_rules', body);
      else await api.patch(`/admin/traffic_rules/${draft.id}`, body);
      toast.success('Traffic Rule Saved. Drive Times Update Now.');
      set_draft(null);
      state.reload();
    } catch (caught) {
      const fields = field_errors(caught);
      if (Object.keys(fields).length > 0) set_errors(fields);
      else toast.error(error_message(caught));
    } finally {
      set_saving(false);
    }
  };

  const remove = async (rule: TrafficRule) => {
    const ok = await confirm({ title: 'Delete This Traffic Rule?', body: 'Drive Times in That Window Go Back to Normal.', confirm_label: 'Delete Rule', danger: true });
    if (!ok) return;
    try {
      await api.del(`/admin/traffic_rules/${rule.id}`);
      toast.success('Traffic Rule Deleted.');
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Traffic Rules</h1>
        <div className="page_actions">
          <Button variant="primary" icon="plus" onClick={() => open()}>
            Add Rule
          </Button>
        </div>
      </div>
      <p className="muted">A multiplier slows driving in a time window. 1.5 means trips take 50 percent longer. Times use the Manila time zone.</p>
      {state.loading && !state.data ? (
        <SkeletonRows count={3} height="3rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : (state.data ?? []).length === 0 ? (
        <EmptyState icon="clock" title="No Traffic Rules" body="Drive Times Use Free-Flow Speed All Day." action={<Button onClick={() => open()}>Add a Rule</Button>} />
      ) : (
        <div className="table_wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Days</th>
                <th>From</th>
                <th>To</th>
                <th className="num">Multiplier</th>
                <th className="col_actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(state.data ?? []).map((rule) => (
                <tr key={rule.id}>
                  <td>{rule.day_type === 'weekday' ? 'Weekdays' : 'Weekends'}</td>
                  <td>{hour_label(rule.start_hour)}</td>
                  <td>{rule.end_hour === 24 ? '24:00' : hour_label(rule.end_hour)}</td>
                  <td className="num">x{rule.multiplier}</td>
                  <td className="col_actions">
                    <IconButton icon="edit" label="Edit Rule" onClick={() => open(rule)} />
                    <IconButton icon="trash" label="Delete Rule" onClick={() => remove(rule)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={draft !== null} title={draft?.id === null ? 'Add Traffic Rule' : 'Edit Traffic Rule'} on_close={() => set_draft(null)} footer={<><Button onClick={() => set_draft(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={save}>Save Rule</Button></>}>
        {draft ? (
          <div className="stack">
            <SelectField label="Days" value={draft.day_type} onChange={(e) => set_draft({ ...draft, day_type: e.target.value as RuleDraft['day_type'] })} error={errors.day_type}>
              <option value="weekday">Weekdays</option>
              <option value="weekend">Weekends</option>
            </SelectField>
            <div className="grid_2">
              <TextField label="Start Hour (0 to 23)" type="number" min={0} max={23} value={draft.start_hour} onChange={(e) => set_draft({ ...draft, start_hour: e.target.value })} error={errors.start_hour} />
              <TextField label="End Hour (0 to 24)" type="number" min={0} max={24} value={draft.end_hour} onChange={(e) => set_draft({ ...draft, end_hour: e.target.value })} error={errors.end_hour} />
            </div>
            <TextField label="Multiplier" type="number" step="0.1" min={0.1} max={10} value={draft.multiplier} onChange={(e) => set_draft({ ...draft, multiplier: e.target.value })} error={errors.multiplier} />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

interface CategoryDraft {
  id: number | null;
  name: string;
  icon: string;
}

export function CategoriesPage() {
  const state = use_async<AdminCategory[]>(async (signal) => (await api.get<{ categories: AdminCategory[] }>('/admin/categories', undefined, signal)).categories, []);
  const toast = use_toast();
  const confirm = use_confirm();
  const [draft, set_draft] = useState<CategoryDraft | null>(null);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState(false);

  const save = async () => {
    if (!draft) return;
    const next: Record<string, string> = {};
    if (!draft.name.trim()) next.name = 'Enter a Name.';
    if (!/^[a-z0-9_-]+$/.test(draft.icon)) next.icon = 'Use lowercase letters, numbers, - or _.';
    set_errors(next);
    if (Object.keys(next).length > 0) return;
    set_saving(true);
    try {
      const body = { name: draft.name.trim(), icon: draft.icon };
      if (draft.id === null) await api.post('/admin/categories', body);
      else await api.patch(`/admin/categories/${draft.id}`, body);
      toast.success('Category Saved.');
      set_draft(null);
      state.reload();
    } catch (caught) {
      const fields = field_errors(caught);
      if (Object.keys(fields).length > 0) set_errors(fields);
      else set_errors({ name: error_message(caught) });
    } finally {
      set_saving(false);
    }
  };

  const remove = async (category: AdminCategory) => {
    const ok = await confirm({ title: `Delete ${category.name}?`, body: 'A Category With Events Cannot Be Deleted.', confirm_label: 'Delete Category', danger: true });
    if (!ok) return;
    try {
      await api.del(`/admin/categories/${category.id}`);
      toast.success('Category Deleted.');
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  return (
    <div className="stack admin_section">
      <div className="page_head">
        <h1>Categories</h1>
        <div className="page_actions">
          <Button variant="primary" icon="plus" onClick={() => { set_errors({}); set_draft({ id: null, name: '', icon: 'tag' }); }}>
            Add Category
          </Button>
        </div>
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
                <th className="col_center">Icon</th>
                <th className="num">Events</th>
                <th className="col_actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(state.data ?? []).map((category) => (
                <tr key={category.id}>
                  <td>
                    <span className="line_dot" style={{ background: line_color(category.id) }} aria-hidden="true" /> {category.name}
                  </td>
                  <td className="col_center">{category.icon}</td>
                  <td className="num">{category.event_count}</td>
                  <td className="col_actions">
                    <IconButton icon="edit" label={`Edit ${category.name}`} onClick={() => { set_errors({}); set_draft({ id: category.id, name: category.name, icon: category.icon }); }} />
                    <IconButton icon="trash" label={`Delete ${category.name}`} onClick={() => remove(category)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={draft !== null} title={draft?.id === null ? 'Add Category' : 'Edit Category'} on_close={() => set_draft(null)} footer={<><Button onClick={() => set_draft(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={save}>Save Category</Button></>}>
        {draft ? (
          <div className="stack">
            <TextField label="Name" value={draft.name} maxLength={60} onChange={(e) => set_draft({ ...draft, name: e.target.value })} error={errors.name} />
            <TextField label="Icon Name" value={draft.icon} maxLength={40} onChange={(e) => set_draft({ ...draft, icon: e.target.value })} error={errors.icon} hint="Lowercase, for Example Music or Food." />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
