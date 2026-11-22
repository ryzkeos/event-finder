import { z } from 'zod';
import { clean_string, id_field } from '../utils/schemas.js';
import { NODE_TYPES } from './types.js';

const weight_field = z.number().min(0).max(10_000_000);

export const node_input_schema = z.object({
  name: clean_string(1, 80),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  type: z.enum(NODE_TYPES),
});

export const node_patch_schema = node_input_schema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required');

export const edge_input_schema = z.object({
  from_node_id: id_field,
  to_node_id: id_field,
  distance_m: weight_field.optional(),
  walk_time_s: weight_field.optional(),
  bike_time_s: weight_field.optional(),
  drive_time_s: weight_field.optional(),
  is_one_way: z.boolean().default(false),
  is_blocked: z.boolean().default(false),
  road_name: clean_string(1, 80).nullable().optional(),
});

export const edge_patch_schema = z
  .object({
    distance_m: weight_field,
    walk_time_s: weight_field,
    bike_time_s: weight_field,
    drive_time_s: weight_field,
    is_one_way: z.boolean(),
    is_blocked: z.boolean(),
    road_name: clean_string(1, 80).nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required');

export type NodeInput = z.input<typeof node_input_schema>;
export type NodePatch = z.input<typeof node_patch_schema>;
export type EdgeInput = z.input<typeof edge_input_schema>;
export type EdgePatch = z.input<typeof edge_patch_schema>;
