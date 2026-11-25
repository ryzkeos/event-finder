import fs from 'node:fs';
import { create_app } from './app.js';
import { purge_expired_sessions } from './auth/session.js';
import { config } from './config.js';
import { db } from './db/connection.js';
import { apply_schema } from './db/schema.js';
import { init_graph } from './graph/index.js';
import { run_reminders } from './notifications/reminders.js';

apply_schema(db);
fs.mkdirSync(config.upload_dir, { recursive: true });
init_graph(db);
purge_expired_sessions();

const purge_timer = setInterval(purge_expired_sessions, 60 * 60 * 1000);
purge_timer.unref();

const reminder_timer = setInterval(() => {
  try {
    run_reminders(db);
  } catch (error) {
    console.error('reminder run failed', error instanceof Error ? error.message : error);
  }
}, 60 * 1000);
reminder_timer.unref();

const server = create_app().listen(config.port, config.host, () => {
  console.log(`api listening on http://${config.host}:${config.port}`);
});

function shutdown() {
  clearInterval(purge_timer);
  clearInterval(reminder_timer);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
