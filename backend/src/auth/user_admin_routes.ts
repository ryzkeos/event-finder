import { Router } from 'express';
import { db } from '../db/connection.js';
import { conflict, not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { parse_id, validate_body } from '../utils/validate.js';
import type { AuthUser, Role } from './auth_types.js';
import { role_schema } from './auth_schemas.js';
import { require_admin } from './middleware.js';

export const user_admin_router = Router();

user_admin_router.use(require_admin);

user_admin_router.get('/', (_req, res) => {
  const users = db.prepare('SELECT id, name, email, role FROM "user" ORDER BY id').all() as AuthUser[];
  res.json({ users });
});

user_admin_router.patch('/:id/role', validate_body(role_schema), (req, res) => {
  const target_id = parse_id(req.params.id);
  const { role } = req.body as { role: Role };
  const actor_id = req.user!.id;

  const change_role = db.transaction((): AuthUser => {
    const target = db.prepare('SELECT id, name, email, role FROM "user" WHERE id = ?').get(target_id) as
      | AuthUser
      | undefined;
    if (!target) throw not_found('user not found');
    if (target.role === role) return target;

    if (target.role === 'admin') {
      const { count } = db.prepare(`SELECT COUNT(*) AS count FROM "user" WHERE role = 'admin'`).get() as {
        count: number;
      };
      if (count <= 1) throw conflict('last_admin', 'the last admin cannot be changed to a normal user');
    }

    db.prepare('UPDATE "user" SET role = ? WHERE id = ?').run(role, target_id);
    write_audit_log(db, {
      actor_id,
      action: role === 'admin' ? 'user.promote' : 'user.demote',
      target_type: 'user',
      target_id,
    });
    return { ...target, role };
  });

  res.json({ user: change_role() });
});
