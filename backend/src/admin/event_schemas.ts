import { z } from 'zod';
import { clean_string, clean_text, id_field } from '../utils/schemas.js';
import { UPLOAD_URL_PATTERN } from './uploads.js';

const iso_datetime = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());

const http_url = z
  .url({ protocol: /^https?$/ })
  .max(500)
  .transform((value) => new URL(value).toString());

const image_url = z.union([z.string().regex(UPLOAD_URL_PATTERN, 'must be an uploaded image'), http_url]);

const tag = clean_string(1, 40).transform((value) => value.toLowerCase());

const base_fields = {
  title: clean_string(3, 120),
  description: clean_text(0, 5000),
  category_id: id_field,
  node_id: id_field.optional(),
  venue_name: clean_string(1, 120),
  address: clean_string(0, 200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  start_at: iso_datetime,
  end_at: iso_datetime,
  price: z.number().min(0).max(1_000_000),
  is_free: z.boolean(),
  capacity: z.number().int().min(1).max(100_000).nullable(),
  image_url: image_url.nullable(),
  organizer_name: clean_string(0, 120),
  contact: clean_string(0, 200),
  website_url: http_url.nullable(),
  tags: z.array(tag).max(15),
};

export const event_create_schema = z
  .object({
    title: base_fields.title,
    description: base_fields.description.default(''),
    category_id: base_fields.category_id,
    node_id: base_fields.node_id,
    venue_name: base_fields.venue_name,
    address: base_fields.address.default(''),
    lat: base_fields.lat,
    lng: base_fields.lng,
    start_at: base_fields.start_at,
    end_at: base_fields.end_at,
    price: base_fields.price.default(0),
    is_free: base_fields.is_free.optional(),
    capacity: base_fields.capacity.default(null),
    image_url: base_fields.image_url.default(null),
    organizer_name: base_fields.organizer_name.default(''),
    contact: base_fields.contact.default(''),
    website_url: base_fields.website_url.default(null),
    tags: base_fields.tags.default([]),
    status: z.enum(['draft', 'published']).default('draft'),
  })
  .refine((value) => value.end_at > value.start_at, { path: ['end_at'], message: 'must be after start_at' })
  .refine((value) => !(value.is_free === true && value.price > 0), {
    path: ['is_free'],
    message: 'a free event must have a price of 0',
  });

export const event_patch_schema = z
  .object(base_fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required')
  .refine((value) => !(value.is_free === true && value.price !== undefined && value.price > 0), {
    path: ['is_free'],
    message: 'a free event must have a price of 0',
  });

const csv_numbers = z
  .string()
  .transform((value) => value.split(',').map((part) => Number(part.trim())))
  .pipe(z.array(z.number().int().positive()).max(30));

const csv_words = <T extends [string, ...string[]]>(values: T) =>
  z
    .string()
    .transform((value) => value.split(',').map((part) => part.trim()).filter(Boolean))
    .pipe(z.array(z.enum(values)).max(values.length));

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use the format YYYY-MM-DD');

export const ADMIN_SORT_FIELDS = ['start_at', 'title', 'status', 'price', 'going_count', 'rating_avg'] as const;

export const admin_event_query = z.object({
  q: z.string().trim().max(100).optional(),
  status: csv_words(['draft', 'published', 'cancelled']).optional(),
  phase: csv_words(['upcoming', 'ongoing', 'ended']).optional(),
  category_ids: csv_numbers.optional(),
  from: ymd.optional(),
  to: ymd.optional(),
  sort: z.enum(ADMIN_SORT_FIELDS).default('start_at'),
  dir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const bulk_schema = z.object({
  action: z.enum(['publish', 'cancel', 'delete']),
  ids: z.array(id_field).min(1).max(100),
});

export type EventCreate = z.infer<typeof event_create_schema>;
export type EventPatch = z.infer<typeof event_patch_schema>;
export type AdminEventQuery = z.infer<typeof admin_event_query>;
