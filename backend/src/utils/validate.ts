import type { RequestHandler } from 'express';
import { z } from 'zod';

export function validate_body<T extends z.ZodType>(schema: T): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}

const id_schema = z.coerce.number().int().positive();

export function parse_id(value: unknown): number {
  return id_schema.parse(value);
}
