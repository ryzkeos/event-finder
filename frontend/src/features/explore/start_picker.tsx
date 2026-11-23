import { useState } from 'react';
import { api, error_message } from '../../api/client';
import type { SavedPlace } from '../../api/types';
import { use_async } from '../../api/use_async';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/ui/icon';
import { Modal } from '../../components/ui/modal';
import { ErrorState, SkeletonRows } from '../../components/ui/states';
import { use_origin } from '../../state/origin';
import { use_toast } from '../../state/toast';

interface Props {
  open: boolean;
  on_close: () => void;
  on_tap_map: () => void;
}

const PLACE_ICON = { home: 'home', school: 'school', work: 'work', custom: 'pin' } as const;

export function StartPicker({ open, on_close, on_tap_map }: Props) {
  const origin = use_origin();
  const toast = use_toast();
  const [locating, set_locating] = useState(false);
  const places = use_async<SavedPlace[]>(async (signal) => (await api.get<{ places: SavedPlace[] }>('/me/places', undefined, signal)).places, [open], open);

  const use_location = async () => {
    set_locating(true);
    try {
      await origin.locate();
      toast.success('Start set to your location.');
      on_close();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : error_message(caught));
    } finally {
      set_locating(false);
    }
  };

  return (
    <Modal open={open} title="Where are you starting from?" on_close={on_close} sheet>
      <div className="stack">
        <Button icon="locate" loading={locating} onClick={use_location}>
          Use my location
        </Button>
        <Button
          icon="pin"
          onClick={() => {
            on_close();
            on_tap_map();
          }}
        >
          Tap a spot on the map
        </Button>

        <h3>Saved places</h3>
        {places.loading ? (
          <SkeletonRows count={2} height="2.8rem" />
        ) : places.error ? (
          <ErrorState error={places.error} on_retry={places.reload} />
        ) : places.data && places.data.length > 0 ? (
          <ul className="pick_list">
            {places.data.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  className="pick_item"
                  onClick={() => {
                    origin.set_start({ kind: 'saved_place', id: place.id, label: place.name });
                    toast.success(`Start set to ${place.name}.`);
                    on_close();
                  }}
                >
                  <Icon name={PLACE_ICON[place.label]} />
                  <span>{place.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">You have no saved places yet. Add one on the Places page.</p>
        )}
        {origin.start ? (
          <Button
            variant="quiet"
            onClick={() => {
              origin.set_start(null);
              on_close();
            }}
          >
            Clear start
          </Button>
        ) : null}
      </div>
    </Modal>
  );
}
