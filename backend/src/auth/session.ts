import crypto from 'node:crypto';
import type { Response } from 'express';
import { config } from '../config.js';
import { db } from '../db/connection.js';
import type { AuthUser } from './auth_types.js';

export const SESSION_COOKIE = 'sid';

const hash_token = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

const cookie_options = () =>
  ({
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookie_secure,
    path: '/',
  }) as const;

export function create_session(user_id: number): { token: string; expires_at: Date } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires_at = new Date(Date.now() + config.session_ttl_ms);
  db.prepare('INSERT INTO session (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    user_id,
    hash_token(token),
    expires_at.toISOString(),
  );
  return { token, expires_at };
}

export function find_session_user(token: string): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.avatar
       FROM session s JOIN "user" u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hash_token(token), new Date().toISOString()) as AuthUser | undefined;
  return row ?? null;
}

export function delete_session(token: string): void {
  db.prepare('DELETE FROM session WHERE token_hash = ?').run(hash_token(token));
}

export function delete_user_sessions(user_id: number): void {
  db.prepare('DELETE FROM session WHERE user_id = ?').run(user_id);
}

export function purge_expired_sessions(): void {
  db.prepare('DELETE FROM session WHERE expires_at <= ?').run(new Date().toISOString());
}

export function set_session_cookie(res: Response, token: string, expires_at: Date): void {
  res.cookie(SESSION_COOKIE, token, { ...cookie_options(), expires: expires_at });
}

export function clear_session_cookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, cookie_options());
}
