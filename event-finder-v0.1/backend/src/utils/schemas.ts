import { z } from 'zod';

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

export function clean_single_line(value: string): string {
  return value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();
}

const MULTILINE_CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export function clean_multiline(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(MULTILINE_CONTROL_CHARS, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const clean_text = (min: number, max: number) =>
  z
    .string()
    .transform(clean_multiline)
    .pipe(z.string().min(min, `must be at least ${min} characters`).max(max, `must be at most ${max} characters`));

export const clean_string =(min: number, max: number) =>
  z
    .string()
    .transform(clean_single_line)
    .pipe(z.string().min(min, `must be at least ${min} characters`).max(max, `must be at most ${max} characters`));

export const id_field = z.number().int().positive();
