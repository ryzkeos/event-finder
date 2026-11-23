import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { nearest_node } from '../graph/index.js';
import { require_auth } from '../auth/middleware.js';
import { bad_request, conflict, not_found } from '../utils/app_error.js';
import { clean_string } from '../utils/schemas.js';
import { parse_id, validate_body } from '../utils/validate.js';

export const place_router = Router();

place_router.use(require_auth);

const MAX_PLACES_PER_USER = 20;
const LABELS = ['home', 'school', 'work', 'custom'] as const;

const place_schema = z.object({
  label: z.enum(LABELS),
  name: clean_string(1, 80),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const place_patch_schema = place_schema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required')
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), 'lat and lng must be given together');

interface PlaceRow {
  id: number;
  label: (typeof LABELS)[number];
  name: string;
  lat: number;
  lng: number;
  node_id: number | null;
}

const PLACE_COLUMNS = 'id, label, name, lat, lng, node_id';

const is_unique_violation = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_UNIQUE';

const label_taken = () => conflict('label_taken', 'you already have a place with this label');

function snap_to_node(lat: number, lng: number): number {
  const nearest = nearest_node(lat, lng);
  if (!nearest) throw conflict('graph_empty', 'the road network has no nodes yet');
  return nearest.node.id;
}

place_router.get('/', (req, res) => {
  const places = db
    .prepare(`SELECT ${PLACE_COLUMNS} FROM saved_place WHERE user_id = ? ORDER BY id`)
    .all(req.user!.id) as PlaceRow[];
  res.json({ places });
});

place_router.post('/', validate_body(place_schema), (req, res) => {
  const user_id = req.user!.id;
  const body = req.body as z.infer<typeof place_schema>;

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM saved_place WHERE user_id = ?').get(user_id) as { count: number };
  if (count >= MAX_PLACES_PER_USER) throw bad_request('too_many_places', `you can save up to ${MAX_PLACES_PER_USER} places`);

  const node_id = snap_to_node(body.lat, body.lng);
  try {
    const result = db
      .prepare('INSERT INTO saved_place (user_id, label, name, lat, lng, node_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(user_id, body.label, body.name, body.lat, body.lng, node_id);
    const place = db.prepare(`SELECT ${PLACE_COLUMNS} FROM saved_place WHERE id = ?`).get(Number(result.lastInsertRowid)) as PlaceRow;
    res.status(201).json({ place });
  } catch (error) {
    if (is_unique_violation(error)) throw label_taken();
    throw error;
  }
});

place_router.patch('/:id', validate_body(place_patch_schema), (req, res) => {
  const user_id = req.user!.id;
  const place_id = parse_id(req.params.id);
  const patch = req.body as Partial<z.infer<typeof place_schema>>;

  const existing = db
    .prepare(`SELECT ${PLACE_COLUMNS} FROM saved_place WHERE id = ? AND user_id = ?`)
    .get(place_id, user_id) as PlaceRow | undefined;
  if (!existing) throw not_found('saved place not found');

  const next = { ...existing, ...patch };
  const node_id = patch.lat !== undefined ? snap_to_node(next.lat, next.lng) : existing.node_id;

  try {
    db.prepare('UPDATE saved_place SET label = ?, name = ?, lat = ?, lng = ?, node_id = ? WHERE id = ? AND user_id = ?').run(
      next.label,
      next.name,
      next.lat,
      next.lng,
      node_id,
      place_id,
      user_id,
    );
  } catch (error) {
    if (is_unique_violation(error)) throw label_taken();
    throw error;
  }

  res.json({ place: { ...next, node_id } });
});

place_router.delete('/:id', (req, res) => {
  const result = db
    .prepare('DELETE FROM saved_place WHERE id = ? AND user_id = ?')
    .run(parse_id(req.params.id), req.user!.id);
  if (result.changes === 0) throw not_found('saved place not found');
  res.json({ ok: true });
});
