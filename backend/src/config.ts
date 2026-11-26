import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const backend_root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const bool_flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const valid_timezone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'invalid timezone');

const env_schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4004),
  DATABASE_PATH: z.string().min(1).default('data/event_finder.sqlite'),
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(25).default(5),
  CORS_ALLOW_LAN: z.enum(['true', 'false']).default('true'),
  FRONTEND_PORT: z.coerce.number().int().min(1).max(65535).default(6004),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:6004,http://127.0.0.1:6004'),
  COOKIE_SECURE: bool_flag,
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  PASSWORD_RESET_ENABLED: bool_flag,
  APP_TIMEZONE: valid_timezone.default('Asia/Manila'),
  SPEED_WALK_KMH: z.coerce.number().positive().default(5),
  SPEED_BIKE_KMH: z.coerce.number().positive().default(15),
  SPEED_DRIVE_KMH: z.coerce.number().positive().default(40),
  LEAVE_BUFFER_MIN: z.coerce.number().int().min(0).max(240).default(10),
  REMINDER_MODE: z.enum(['walk', 'bike', 'drive']).default('walk'),
});

const parsed = env_schema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  console.error(`invalid environment configuration\n${lines.join('\n')}`);
  process.exit(1);
}

const env = parsed.data;
const kmh_to_mps = (kmh: number) => kmh / 3.6;

export const MAX_ROUTE_ALTERNATIVES = 3;

export const config = {
  node_env: env.NODE_ENV,
  host: env.HOST,
  port: env.PORT,
  database_path: path.resolve(backend_root, env.DATABASE_PATH),
  upload_dir: path.resolve(backend_root, env.UPLOAD_DIR),
  max_upload_bytes: Math.round(env.MAX_UPLOAD_MB * 1024 * 1024),
  cors_allow_lan: env.CORS_ALLOW_LAN === 'true',
  frontend_port: env.FRONTEND_PORT,
  cors_origins: env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  cookie_secure: env.COOKIE_SECURE,
  session_ttl_ms: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  bcrypt_rounds: env.BCRYPT_ROUNDS,
  password_reset_enabled: env.PASSWORD_RESET_ENABLED,
  timezone: env.APP_TIMEZONE,
  leave_buffer_s: env.LEAVE_BUFFER_MIN * 60,
  reminder_mode: env.REMINDER_MODE,
  speeds_mps: {
    walk: kmh_to_mps(env.SPEED_WALK_KMH),
    bike: kmh_to_mps(env.SPEED_BIKE_KMH),
    drive: kmh_to_mps(env.SPEED_DRIVE_KMH),
  },
} as const;

const LAN_HOST = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})$/;

export function is_allowed_origin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (config.cors_origins.includes(origin)) return true;
  if (!config.cors_allow_lan) return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && url.port === String(config.frontend_port) && LAN_HOST.test(url.hostname);
  } catch {
    return false;
  }
}
