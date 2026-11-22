import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { forbidden, unauthorized } from '../utils/app_error.js';
import type { Role } from './auth_types.js';
import { SESSION_COOKIE, find_session_user } from './session.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const origin_guard: RequestHandler = (req, _res, next) => {
  if (!SAFE_METHODS.has(req.method)) {
    const origin = req.get('origin');
    if (origin && !config.cors_origins.includes(origin)) throw forbidden('origin not allowed');
  }
  next();
};

export const load_session: RequestHandler = (req, _res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string' && token.length > 0 && token.length <= 128) {
    req.user = find_session_user(token) ?? undefined;
  }
  next();
};

export const require_auth: RequestHandler = (req, _res, next) => {
  if (!req.user) throw unauthorized();
  next();
};

export const require_role =
  (role: Role): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw unauthorized();
    if (req.user.role !== role) throw forbidden();
    next();
  };

export const require_admin = require_role('admin');
