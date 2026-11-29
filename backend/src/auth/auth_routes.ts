import { Router } from 'express';
import { db } from '../db/connection.js';
import { AppError, conflict } from '../utils/app_error.js';
import { validate_body } from '../utils/validate.js';
import type { AuthUser } from './auth_types.js';
import { login_schema, password_change_schema, profile_schema, signup_schema } from './auth_schemas.js';
import { require_auth } from './middleware.js';
import { burn_password_check, hash_password, verify_password } from './password.js';
import { auth_rate_limit } from './rate_limit.js';
import {
  SESSION_COOKIE,
  clear_session_cookie,
  create_session,
  delete_session,
  delete_user_sessions,
  set_session_cookie,
} from './session.js';
import type { Response } from 'express';

export const auth_router = Router();

const is_unique_violation = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_UNIQUE';

const start_session = (res: Response, user_id: number) => {
  const session = create_session(user_id);
  set_session_cookie(res, session.token, session.expires_at);
};

auth_router.post('/signup', auth_rate_limit, validate_body(signup_schema), async (req, res) => {
  const { name, email, password } = req.body as { name: string; email: string; password: string };
  const password_hash = await hash_password(password);

  let user_id: number;
  try {
    const result = db
      .prepare(`INSERT INTO "user" (name, email, password_hash, role) VALUES (?, ?, ?, 'user')`)
      .run(name, email, password_hash);
    user_id = Number(result.lastInsertRowid);
  } catch (error) {
    if (is_unique_violation(error)) throw conflict('email_taken', 'that email is already registered');
    throw error;
  }

  start_session(res, user_id);
  const user: AuthUser = { id: user_id, name, email, role: 'user' };
  res.status(201).json({ user });
});

auth_router.post('/login', auth_rate_limit, validate_body(login_schema), async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  const invalid = new AppError(401, 'invalid_credentials', 'email or password is wrong');

  const row = db
    .prepare('SELECT id, name, email, role, phone, avatar, password_hash FROM "user" WHERE email = ?')
    .get(email) as (AuthUser & { password_hash: string }) | undefined;

  if (!row) {
    await burn_password_check(password);
    throw invalid;
  }
  if (!(await verify_password(password, row.password_hash))) throw invalid;

  const previous_token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof previous_token === 'string') delete_session(previous_token);

  start_session(res, row.id);
  const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role, phone: row.phone, avatar: row.avatar };
  res.json({ user });
});

auth_router.post('/logout', (req, res) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string') delete_session(token);
  clear_session_cookie(res);
  res.json({ ok: true });
});

auth_router.get('/me', require_auth, (req, res) => {
  res.json({ user: req.user });
});

const own_user = (id: number) =>
  db.prepare('SELECT id, name, email, role, phone, avatar FROM "user" WHERE id = ?').get(id) as AuthUser;

auth_router.patch('/me', require_auth, validate_body(profile_schema), (req, res) => {
  const current = req.user as AuthUser;
  const body = req.body as { name?: string; email?: string; phone?: string | null; avatar?: string | null };
  const next = {
    name: body.name ?? current.name,
    email: body.email ?? current.email,
    phone: body.phone === undefined ? (current.phone ?? null) : body.phone,
    avatar: body.avatar === undefined ? (current.avatar ?? null) : body.avatar,
  };
  try {
    db.prepare('UPDATE "user" SET name = ?, email = ?, phone = ?, avatar = ? WHERE id = ?').run(next.name, next.email, next.phone, next.avatar, current.id);
  } catch (error) {
    if (is_unique_violation(error)) throw conflict('email_taken', 'that email is already registered');
    throw error;
  }
  res.json({ user: own_user(current.id) });
});

auth_router.post('/me/password', auth_rate_limit, require_auth, validate_body(password_change_schema), async (req, res) => {
  const current = req.user as AuthUser;
  const { current_password, new_password } = req.body as { current_password: string; new_password: string };
  const row = db.prepare('SELECT password_hash FROM "user" WHERE id = ?').get(current.id) as { password_hash: string };
  if (!(await verify_password(current_password, row.password_hash))) throw new AppError(400, 'invalid_credentials', 'current password is wrong');
  const hash = await hash_password(new_password);
  db.prepare('UPDATE "user" SET password_hash = ? WHERE id = ?').run(hash, current.id);
  delete_user_sessions(current.id);
  start_session(res, current.id);
  res.json({ ok: true });
});
