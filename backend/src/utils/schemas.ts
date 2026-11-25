import { z } from 'zod';

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

export function clean_single_line(value: string): string {
  return value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();
}

export const clean_string = (min: number, max: number) =>
  z
    .string()
    .transform(clean_single_line)
    .pipe(z.string().min(min, `must be at least ${min} characters`).max(max, `must be at most ${max} characters`));

export const id_field = z.number().int().positive();
