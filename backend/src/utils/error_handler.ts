import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from './app_error.js';

export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

const send_error = (
  res: Parameters<RequestHandler>[1],
  status: number,
  code: string,
  message: string,
  details?: unknown,
) => {
  const body: ErrorBody = { error: { code, message } };
  if (details !== undefined) body.error.details = details;
  res.status(status).json(body);
};

export const not_found_handler: RequestHandler = (_req, res) => {
  send_error(res, 404, 'not_found', 'route not found');
};

export const error_handler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    send_error(res, err.status, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    send_error(res, 400, 'validation_error', 'request data is not valid', details);
    return;
  }

  if ((err as { name?: string } | null)?.name === 'MulterError') {
    const code = (err as { code?: string }).code;
    if (code === 'LIMIT_FILE_SIZE') {
      send_error(res, 413, 'file_too_large', 'the file is larger than the allowed size');
    } else {
      send_error(res, 400, 'invalid_upload', 'the upload is not valid');
    }
    return;
  }

  const body_error_type = (err as { type?: string } | null)?.type;
  if (body_error_type === 'entity.parse.failed') {
    send_error(res, 400, 'invalid_json', 'request body is not valid json');
    return;
  }
  if (body_error_type === 'entity.too.large') {
    send_error(res, 413, 'payload_too_large', 'request body is too large');
    return;
  }

  console.error(err instanceof Error ? err.stack : err);
  send_error(res, 500, 'internal_error', 'something went wrong');
};
