import type { Db } from '../db/connection.js';

export interface AuditEntry {
  actor_id: number | null;
  action: string;
  target_type: string;
  target_id: number | null;
}

export function write_audit_log(database: Db, entry: AuditEntry): void {
  database
    .prepare('INSERT INTO audit_log (actor_id, action, target_type, target_id) VALUES (?, ?, ?, ?)')
    .run(entry.actor_id, entry.action, entry.target_type, entry.target_id);
}
