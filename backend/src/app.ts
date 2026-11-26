import cookie_parser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { auth_router } from './auth/auth_routes.js';
import { load_session, origin_guard, require_admin } from './auth/middleware.js';
import { password_reset_router } from './auth/password_reset_routes.js';
import { user_admin_router } from './auth/user_admin_routes.js';
import { admin_category_router, admin_traffic_router, category_read_router } from './admin/config_routes.js';
import { admin_event_router } from './admin/event_routes.js';
import { admin_graph_router } from './admin/graph_routes.js';
import {
  admin_audit_router,
  admin_dashboard_router,
  admin_export_router,
  admin_review_router,
} from './admin/report_routes.js';
import { upload_router } from './admin/uploads.js';
import { config, is_allowed_origin } from './config.js';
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
  app.use(cors({ origin: (origin, done) => done(null, is_allowed_origin(origin)), credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookie_parser());
  app.use(origin_guard);
  app.use(load_session);

  app.use('/uploads', express.static(config.upload_dir, { index: false, dotfiles: 'ignore', maxAge: '1h' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth/password_reset', password_reset_router);
  app.use('/api/auth', auth_router);
  const admin_router = express.Router();
  admin_router.use(require_admin);
  admin_router.use('/users', user_admin_router);
  admin_router.use('/events', admin_event_router);
  admin_router.use('/uploads', upload_router);
  admin_router.use('/graph', admin_graph_router);
  admin_router.use('/traffic_rules', admin_traffic_router);
  admin_router.use('/categories', admin_category_router);
  admin_router.use('/reviews', admin_review_router);
  admin_router.use('/dashboard', admin_dashboard_router);
  admin_router.use('/audit_log', admin_audit_router);
  admin_router.use('/export', admin_export_router);
  app.use('/api/admin', admin_router);
  app.use('/api/categories', category_read_router);
  app.use('/api/events', event_router);
  app.use('/api/graph', graph_router);
  app.use('/api/me/places', place_router);
  app.use('/api/me/notifications', notification_router);
  app.use('/api/me', me_router);

  app.use(not_found_handler);
  app.use(error_handler);

  return app;
}
