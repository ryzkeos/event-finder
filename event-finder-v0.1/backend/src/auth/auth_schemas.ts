import { z } from 'zod';
import { clean_string } from '../utils/schemas.js';

const email_field = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const password_field = z
  .string()
  .min(8, 'must be at least 8 characters')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'must be at most 72 bytes');

export const signup_schema = z.object({
  name: clean_string(1, 80),
  email: email_field,
  password: password_field,
});

export const login_schema = z.object({
  email: email_field,
  password: z.string().min(1).max(200),
});

export const role_schema = z.object({
  role: z.enum(['admin', 'user']),
});

export const password_reset_request_schema = z.object({
  email: email_field,
});

export const password_reset_confirm_schema = z.object({
  token: z.string().min(20).max(128),
  password: password_field,
});
