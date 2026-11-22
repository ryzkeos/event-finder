// not secure: draft stub behind PASSWORD_RESET_ENABLED. the token is stored as plain text and
// returned in the response because no email is sent. replace before any real use.
import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { config } from '../config.js';
import { db } from '../db/connection.js';
import { AppError, bad_request } from '../utils/app_error.js';
import { validate_body } from '../utils/validate.js';
import { password_reset_confirm_schema, password_reset_request_schema } from './auth_schemas.js';
import { hash_password } from './password.js';
import { auth_rate_limit } from './rate_limit.js';
import { delete_user_sessions } from './session.js';

export const password_reset_router = Router();

const RESET_TTL_MS = 15 * 60 * 1000;

const require_enabled: RequestHandler = (_req, _res, next) => {
  if (!config.password_reset_enabled) {
    throw new AppError(404, 'feature_disabled', 'password reset is not available');
  }
  next();
};

password_reset_router.use(require_enabled);

password_reset_router.post(
  '/request',
  auth_rate_limit,
  validate_body(password_reset_request_schema),
  (req, res) => {
    const { email } = req.body as { email: string };
    const user = db.prepare('SELECT id FROM "user" WHERE email = ?').get(email) as { id: number } | undefined;

    if (!user) {
      res.json({ ok: true, insecure_stub: true });
      return;
    }

    const token = crypto.randomBytes(24).toString('hex');
    db.prepare('INSERT INTO password_reset (user_id, token, expires_at) VALUES (?, ?, ?)').run(
      user.id,
      token,
      new Date(Date.now() + RESET_TTL_MS).toISOString(),
    );
    res.json({ ok: true, insecure_stub: true, token });
  },
);

password_reset_router.post(
  '/confirm',
  auth_rate_limit,
  validate_body(password_reset_confirm_schema),
  async (req, res) => {
    const { token, password } = req.body as { token: string; password: string };
    const invalid = bad_request('invalid_token', 'reset token is invalid or expired');

    const row = db
      .prepare('SELECT id, user_id FROM password_reset WHERE token = ? AND used = 0 AND expires_at > ?')
      .get(token, new Date().toISOString()) as { id: number; user_id: number } | undefined;
    if (!row) throw invalid;

    const password_hash = await hash_password(password);

    const apply_reset = db.transaction(() => {
      const claimed = db.prepare('UPDATE password_reset SET used = 1 WHERE id = ? AND used = 0').run(row.id);
      if (claimed.changes !== 1) throw invalid;
      db.prepare('UPDATE "user" SET password_hash = ? WHERE id = ?').run(password_hash, row.user_id);
      delete_user_sessions(row.user_id);
    });
    apply_reset();

    res.json({ ok: true, insecure_stub: true });
  },
);
