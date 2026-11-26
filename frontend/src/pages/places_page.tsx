import { useState } from 'react';
import { api, error_message, field_errors } from '../api/client';
import { use_graph } from '../api/data';
import type { SavedPlace } from '../api/types';
import { use_async } from '../api/use_async';
import { Button, IconButton } from '../components/ui/button';
import { SelectField, TextField } from '../components/ui/fields';
import { Icon } from '../components/ui/icon';
import { Marquee } from '../components/ui/marquee';
import { Modal, use_confirm } from '../components/ui/modal';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { MapSurface } from '../map/map_surface';
import { use_origin } from '../state/origin';
import { use_toast } from '../state/toast';

const ICONS = { home: 'home', school: 'school', work: 'work', custom: 'pin' } as const;
type Label = SavedPlace['label'];

interface Draft {
  id: number | null;
  label: Label;
  name: string;
  point: { lat: number; lng: number } | null;
}

const BLANK: Draft = { id: null, label: 'home', name: '', point: null };

export function PlacesPage() {
  const state = use_async<SavedPlace[]>(async (signal) => (await api.get<{ places: SavedPlace[] }>('/me/places', undefined, signal)).places, []);
  const graph = use_graph();
  const toast = use_toast();
  const confirm = use_confirm();
  const origin = use_origin();
  const [draft, set_draft] = useState<Draft | null>(null);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState(false);

  const open_new = () => {
    set_errors({});
    set_draft(BLANK);
  };

  const open_edit = (place: SavedPlace) => {
    set_errors({});
    set_draft({ id: place.id, label: place.label, name: place.name, point: { lat: place.lat, lng: place.lng } });
  };

  const locate_draft = () => {
    if (!navigator.geolocation) {
      toast.error('Your Browser Cannot Share Its Location. Tap the Map Instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => set_draft((current) => (current ? { ...current, point: { lat: position.coords.latitude, lng: position.coords.longitude } } : current)),
      () => toast.error('Location is blocked. Tap the map instead.'),
      { timeout: 10000 },
    );
  };

  const save = async () => {
    if (!draft) return;
    const next: Record<string, string> = {};
    if (!draft.name.trim()) next.name = 'Enter a Name.';
    if (!draft.point) next.point = 'Choose a Spot on the Map or Use Your Location.';
    set_errors(next);
    if (Object.keys(next).length > 0 || !draft.point) return;
    set_saving(true);
    try {
      const body = { label: draft.label, name: draft.name.trim(), lat: draft.point.lat, lng: draft.point.lng };
      if (draft.id === null) await api.post('/me/places', body);
      else await api.patch(`/me/places/${draft.id}`, body);
      toast.success('Place Saved.');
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

  const remove = async (place: SavedPlace) => {
    const ok = await confirm({ title: `Delete ${place.name}?`, body: 'You Can Add It Again Later.', confirm_label: 'Delete Place', danger: true });
    if (!ok) return;
    try {
      await api.del(`/me/places/${place.id}`);
      if (origin.start?.kind === 'saved_place' && origin.start.id === place.id) origin.set_start(null);
      toast.success('Place Deleted.');
      state.reload();
    } catch (caught) {
      toast.error(error_message(caught));
    }
  };

  const places = state.data ?? [];

  return (
    <div className="page page_narrow_ish">
      <div className="page_head">
        <h1>Saved Places</h1>
        <Button variant="primary" icon="plus" onClick={open_new}>
          Add Place
        </Button>
      </div>

      {state.loading && !state.data ? (
        <SkeletonRows count={3} height="4rem" />
      ) : state.error ? (
        <ErrorState error={state.error} on_retry={state.reload} />
      ) : places.length === 0 ? (
        <EmptyState icon="pin" title="No Saved Places" body="Save Home, School or Work so Routes Can Start There With One Tap." action={<Button onClick={open_new}>Add a Place</Button>} />
      ) : (
        <ul className="place_list">
          {places.map((place) => (
            <li key={place.id}>
              <span className="place_icon">
                <Icon name={ICONS[place.label]} />
              </span>
              <div className="place_body">
                <strong>
                  <Marquee>{place.name}</Marquee>
                </strong>
                <span className="muted">
                  <Marquee>{place.label === 'custom' ? 'Custom Place' : place.label[0].toUpperCase() + place.label.slice(1)}</Marquee>
                </span>
              </div>
              <div className="place_actions">
                <Button
                  small
                  icon="pin"
                  aria-label={`Use ${place.name} as Start`}
                  onClick={() => {
                    origin.set_start({ kind: 'saved_place', id: place.id, label: place.name });
                    toast.success(`Start set to ${place.name}.`);
                  }}
                >
                  <span className="btn_label">Use as Start</span>
                </Button>
                <IconButton icon="edit" label={`Edit ${place.name}`} onClick={() => open_edit(place)} />
                <IconButton icon="trash" label={`Delete ${place.name}`} onClick={() => remove(place)} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={draft !== null}
        title={draft?.id === null ? 'Add a Place' : 'Edit Place'}
        on_close={() => set_draft(null)}
        wide
        footer={
          <>
            <Button onClick={() => set_draft(null)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={save}>
              Save Place
            </Button>
          </>
        }
      >
        {draft ? (
          <div className="stack">
            <SelectField label="Type" value={draft.label} onChange={(event) => set_draft({ ...draft, label: event.target.value as Label })} error={errors.label}>
              <option value="home">Home</option>
              <option value="school">School</option>
              <option value="work">Work</option>
              <option value="custom">Custom</option>
            </SelectField>
            <TextField label="Name" value={draft.name} maxLength={80} onChange={(event) => set_draft({ ...draft, name: event.target.value })} error={errors.name} />
            <div className="locate_block">
              <Button className="btn_block" icon="locate" onClick={locate_draft}>
                Use My Location
              </Button>
              <div className="divider_label" role="separator">
                <span>Or Tap the Map</span>
              </div>
            </div>
            <div className="picker_map">
              {graph.data ? (
                <MapSurface graph={graph.data} label="Place Location" pin_marker={draft.point ? { ...draft.point, label: 'Place' } : null} on_map_click={(lat, lng) => set_draft((current) => (current ? { ...current, point: { lat, lng } } : current))} />
              ) : (
                <SkeletonRows count={1} height="100%" />
              )}
            </div>
            {errors.point ? (
              <p className="field_error" role="alert">
                {errors.point}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
