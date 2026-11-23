import { Router } from 'express';
import { z } from 'zod';
import { require_auth } from '../auth/middleware.js';
import { conflict } from '../utils/app_error.js';
import { get_graph_snapshot, nearest_node } from './index.js';

export const graph_router = Router();

graph_router.use(require_auth);

const snap_query = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

graph_router.get('/', (_req, res) => {
  res.json(get_graph_snapshot());
});

graph_router.get('/snap', (req, res) => {
  const { lat, lng } = snap_query.parse(req.query);
  const nearest = nearest_node(lat, lng);
  if (!nearest) throw conflict('graph_empty', 'the road network has no nodes yet');
  res.json({ node: nearest.node, distance_m: Math.round(nearest.distance_m) });
});
