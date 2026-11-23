import type { Category } from '../../api/types';
import { Button } from '../../components/ui/button';
import { CheckBox, SelectField, Switch, TextField } from '../../components/ui/fields';
import { line_style } from '../../lib/category_color';
import { DEFAULT_FILTERS, type Filters } from './filters';

interface Props {
  filters: Filters;
  categories: Category[];
  has_start: boolean;
  on_change: (next: Filters) => void;
}

export function FiltersPanel({ filters, categories, has_start, on_change }: Props) {
  const patch = (value: Partial<Filters>) => on_change({ ...filters, ...value });
  const toggle_category = (id: number) => patch({ category_ids: filters.category_ids.includes(id) ? filters.category_ids.filter((item) => item !== id) : [...filters.category_ids, id] });

  return (
    <div className="stack filters">
      <fieldset className="chip_group">
        <legend>Categories</legend>
        <div className="row">
          {categories.map((category) => (
            <button key={category.id} type="button" className="chip" style={line_style(category.id)} aria-pressed={filters.category_ids.includes(category.id)} onClick={() => toggle_category(category.id)}>
              <span className="chip_dot" aria-hidden="true" />
              {category.name}
            </button>
          ))}
        </div>
      </fieldset>

      <SelectField label="When" value={filters.date_range} onChange={(event) => patch({ date_range: event.target.value as Filters['date_range'] })}>
        <option value="">Any time</option>
        <option value="today">Today</option>
        <option value="this_week">This week</option>
        <option value="this_weekend">This weekend</option>
        <option value="custom">Pick dates</option>
      </SelectField>
      {filters.date_range === 'custom' ? (
        <div className="grid_2">
          <TextField label="From" type="date" value={filters.from} onChange={(event) => patch({ from: event.target.value })} />
          <TextField label="To" type="date" value={filters.to} onChange={(event) => patch({ to: event.target.value })} />
        </div>
      ) : null}

      <SelectField label="Price" value={filters.is_free} onChange={(event) => patch({ is_free: event.target.value as Filters['is_free'] })}>
        <option value="">Any price</option>
        <option value="true">Free only</option>
        <option value="false">Paid only</option>
      </SelectField>
      {filters.is_free !== 'true' ? <TextField label="Highest price (PHP)" type="number" min={0} inputMode="numeric" value={filters.price_max} onChange={(event) => patch({ price_max: event.target.value })} /> : null}

      <SelectField label="Rating" value={filters.min_rating} onChange={(event) => patch({ min_rating: event.target.value })}>
        <option value="">Any rating</option>
        <option value="3">3 stars and up</option>
        <option value="4">4 stars and up</option>
        <option value="4.5">4.5 stars and up</option>
      </SelectField>

      <TextField
        label="Within (minutes)"
        type="number"
        min={1}
        inputMode="numeric"
        value={filters.max_minutes}
        onChange={(event) => patch({ max_minutes: event.target.value })}
        disabled={!has_start}
        hint={has_start ? undefined : 'Set your start to search by travel time.'}
      />
      <Switch label="Count road travel time, not straight distance" checked={filters.by_route} disabled={!has_start || !filters.max_minutes} onChange={(event) => patch({ by_route: event.target.checked })} />
      <CheckBox label="Include events that have ended" checked={filters.include_ended} onChange={(event) => patch({ include_ended: event.target.checked })} />

      <Button variant="quiet" onClick={() => on_change({ ...DEFAULT_FILTERS, mode: filters.mode, sort: filters.sort, q: filters.q })}>
        Clear filters
      </Button>
    </div>
  );
}
