import cookie_parser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { auth_router } from './auth/auth_routes.js';
import { load_session, origin_guard } from './auth/middleware.js';
import { password_reset_router } from './auth/password_reset_routes.js';
import { user_admin_router } from './auth/user_admin_routes.js';
import { config } from './config.js';
import { event_router } from './events/event_routes.js';
import { graph_router } from './graph/graph_routes.js';
import { me_router } from './me/me_routes.js';
import { place_router } from './me/place_routes.js';
import { notification_router } from './notifications/notification_routes.js';
import { error_handler, not_found_handler } from './utils/error_handler.js';

export function create_app() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.cors_origins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookie_parser());
  app.use(origin_guard);
  app.use(load_session);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth/password_reset', password_reset_router);
  app.use('/api/auth', auth_router);
  app.use('/api/admin/users', user_admin_router);
  app.use('/api/events', event_router);
  app.use('/api/graph', graph_router);
  app.use('/api/me/places', place_router);
  app.use('/api/me/notifications', notification_router);
  app.use('/api/me', me_router);

  app.use(not_found_handler);
  app.use(error_handler);

  return app;
}
