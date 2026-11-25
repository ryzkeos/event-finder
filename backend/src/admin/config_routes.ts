import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { require_auth } from '../auth/middleware.js';
import { rebuild_graph } from '../graph/index.js';
import { bad_request, conflict, not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { clean_string } from '../utils/schemas.js';
import { parse_id, validate_body } from '../utils/validate.js';

const is_unique_violation = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_UNIQUE';

const rule_fields = {
  day_type: z.enum(['weekday', 'weekend']),
  start_hour: z.number().int().min(0).max(23),
  end_hour: z.number().int().min(0).max(24),
  multiplier: z.number().min(0.1).max(10),
};

const rule_create_schema = z
  .object(rule_fields)
  .refine((value) => value.start_hour !== value.end_hour, { path: ['end_hour'], message: 'must differ from start_hour' });

const rule_patch_schema = z
  .object(rule_fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required');

interface RuleRow {
  id: number;
  day_type: 'weekday' | 'weekend';
  start_hour: number;
  end_hour: number;
  multiplier: number;
}

export const admin_traffic_router = Router();

admin_traffic_router.get('/', (_req, res) => {
  const rules = db
    .prepare('SELECT id, day_type, start_hour, end_hour, multiplier FROM traffic_rule ORDER BY day_type DESC, start_hour, id')
    .all() as RuleRow[];
  res.json({ rules });
});

admin_traffic_router.post('/', validate_body(rule_create_schema), (req, res) => {
  const body = req.body as z.infer<typeof rule_create_schema>;
  const id = db.transaction(() => {
    const result = db
      .prepare('INSERT INTO traffic_rule (day_type, start_hour, end_hour, multiplier) VALUES (?, ?, ?, ?)')
      .run(body.day_type, body.start_hour, body.end_hour, body.multiplier);
    const rule_id = Number(result.lastInsertRowid);
    write_audit_log(db, { actor_id: req.user!.id, action: 'traffic_rule.create', target_type: 'traffic_rule', target_id: rule_id });
    return rule_id;
  })();
  rebuild_graph();
  res.status(201).json({ rule: { id, ...body } });
});

admin_traffic_router.patch('/:id', validate_body(rule_patch_schema), (req, res) => {
  const id = parse_id(req.params.id);
  const patch = req.body as Partial<z.infer<typeof rule_create_schema>>;

  const rule = db.transaction(() => {
    const existing = db
      .prepare('SELECT id, day_type, start_hour, end_hour, multiplier FROM traffic_rule WHERE id = ?')
      .get(id) as RuleRow | undefined;
    if (!existing) throw not_found('traffic rule not found');

    const next = { ...existing, ...patch };
    if (next.start_hour === next.end_hour) throw bad_request('invalid_hours', 'end_hour must differ from start_hour');

    db.prepare('UPDATE traffic_rule SET day_type = ?, start_hour = ?, end_hour = ?, multiplier = ? WHERE id = ?').run(
      next.day_type,
      next.start_hour,
      next.end_hour,
      next.multiplier,
      id,
    );
    write_audit_log(db, { actor_id: req.user!.id, action: 'traffic_rule.update', target_type: 'traffic_rule', target_id: id });
    return next;
  })();
  rebuild_graph();
  res.json({ rule });
});

admin_traffic_router.delete('/:id', (req, res) => {
  const id = parse_id(req.params.id);
  db.transaction(() => {
    const result = db.prepare('DELETE FROM traffic_rule WHERE id = ?').run(id);
    if (result.changes === 0) throw not_found('traffic rule not found');
    write_audit_log(db, { actor_id: req.user!.id, action: 'traffic_rule.delete', target_type: 'traffic_rule', target_id: id });
  })();
  rebuild_graph();
  res.json({ ok: true });
});

const category_fields = {
  name: clean_string(1, 60),
  icon: clean_string(1, 40).pipe(z.string().regex(/^[a-z0-9_-]+$/, 'use lowercase letters, numbers, - or _')),
};
const category_create_schema = z.object(category_fields);
const category_patch_schema = z
  .object(category_fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required');

const name_taken = () => conflict('name_taken', 'a category with this name already exists');

function ensure_name_free(name: string, own_id: number | null): void {
  const clash = db
    .prepare('SELECT 1 FROM category WHERE lower(name) = lower(?) AND id <> ?')
    .get(name, own_id ?? -1);
  if (clash) throw name_taken();
}

export const category_read_router = Router();
category_read_router.use(require_auth);
category_read_router.get('/', (_req, res) => {
  res.json({ categories: db.prepare('SELECT id, name, icon FROM category ORDER BY name COLLATE NOCASE').all() });
});

export const admin_category_router = Router();

admin_category_router.get('/', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.icon,
              (SELECT COUNT(*) FROM event e WHERE e.category_id = c.id AND e.deleted_at IS NULL) AS event_count
       FROM category c ORDER BY c.name COLLATE NOCASE`,
    )
    .all();
  res.json({ categories });
});

admin_category_router.post('/', validate_body(category_create_schema), (req, res) => {
  const body = req.body as z.infer<typeof category_create_schema>;
  try {
    const id = db.transaction(() => {
      ensure_name_free(body.name, null);
      const result = db.prepare('INSERT INTO category (name, icon) VALUES (?, ?)').run(body.name, body.icon);
      const category_id = Number(result.lastInsertRowid);
      write_audit_log(db, { actor_id: req.user!.id, action: 'category.create', target_type: 'category', target_id: category_id });
      return category_id;
    })();
    res.status(201).json({ category: { id, ...body } });
  } catch (error) {
    if (is_unique_violation(error)) throw name_taken();
    throw error;
  }
});

admin_category_router.patch('/:id', validate_body(category_patch_schema), (req, res) => {
  const id = parse_id(req.params.id);
  const patch = req.body as Partial<z.infer<typeof category_create_schema>>;
  try {
    const category = db.transaction(() => {
      const existing = db.prepare('SELECT id, name, icon FROM category WHERE id = ?').get(id) as
        | { id: number; name: string; icon: string }
        | undefined;
      if (!existing) throw not_found('category not found');
      const next = { ...existing, ...patch };
      ensure_name_free(next.name, id);
      db.prepare('UPDATE category SET name = ?, icon = ? WHERE id = ?').run(next.name, next.icon, id);
      write_audit_log(db, { actor_id: req.user!.id, action: 'category.update', target_type: 'category', target_id: id });
      return next;
    })();
    res.json({ category });
  } catch (error) {
    if (is_unique_violation(error)) throw name_taken();
    throw error;
  }
});

admin_category_router.delete('/:id', (req, res) => {
  const id = parse_id(req.params.id);
  db.transaction(() => {
    if (!db.prepare('SELECT 1 FROM category WHERE id = ?').get(id)) throw not_found('category not found');
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM event WHERE category_id = ?').get(id) as { count: number };
    if (count > 0) {
      throw conflict('category_in_use', 'move or delete the events in this category first', { event_count: count });
    }
    db.prepare('DELETE FROM category WHERE id = ?').run(id);
    write_audit_log(db, { actor_id: req.user!.id, action: 'category.delete', target_type: 'category', target_id: id });
  })();
  res.json({ ok: true });
});
