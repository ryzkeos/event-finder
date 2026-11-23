import { Router } from 'express';
import { db } from '../db/connection.js';
import {
  add_edge,
  add_node,
  rebuild_graph,
  remove_edge,
  remove_node,
  update_edge,
  update_node,
  verify_graph,
  edge_input_schema,
  edge_patch_schema,
  node_input_schema,
  node_patch_schema,
} from '../graph/index.js';
import { write_audit_log } from '../utils/audit.js';
import { parse_id, validate_body } from '../utils/validate.js';

export const admin_graph_router = Router();

function audited<T>(actor_id: number, action: string, target_type: string, run: () => T, target_of: (result: T) => number): T {
  try {
    return db.transaction(() => {
      const result = run();
      write_audit_log(db, { actor_id, action, target_type, target_id: target_of(result) });
      return result;
    })();
  } catch (error) {
    rebuild_graph();
    throw error;
  }
}

admin_graph_router.get('/verify', (_req, res) => {
  res.json(verify_graph());
});

admin_graph_router.post('/nodes', validate_body(node_input_schema), (req, res) => {
  const node = audited(req.user!.id, 'graph.node_add', 'node', () => add_node(req.body), (created) => created.id);
  res.status(201).json({ node });
});

admin_graph_router.patch('/nodes/:id', validate_body(node_patch_schema), (req, res) => {
  const node_id = parse_id(req.params.id);
  const node = audited(req.user!.id, 'graph.node_update', 'node', () => update_node(node_id, req.body), () => node_id);
  res.json({ node });
});

admin_graph_router.delete('/nodes/:id', (req, res) => {
  const node_id = parse_id(req.params.id);
  audited(req.user!.id, 'graph.node_remove', 'node', () => remove_node(node_id), () => node_id);
  res.json({ ok: true });
});

admin_graph_router.post('/edges', validate_body(edge_input_schema), (req, res) => {
  const edge = audited(req.user!.id, 'graph.edge_add', 'edge', () => add_edge(req.body), (created) => created.id);
  res.status(201).json({ edge });
});

admin_graph_router.patch('/edges/:id', validate_body(edge_patch_schema), (req, res) => {
  const edge_id = parse_id(req.params.id);
  const patch = req.body as { is_blocked?: boolean };
  const action = Object.keys(patch).length === 1 && patch.is_blocked !== undefined
    ? patch.is_blocked ? 'graph.edge_block' : 'graph.edge_unblock'
    : 'graph.edge_update';
  const edge = audited(req.user!.id, action, 'edge', () => update_edge(edge_id, req.body), () => edge_id);
  res.json({ edge });
});

admin_graph_router.delete('/edges/:id', (req, res) => {
  const edge_id = parse_id(req.params.id);
  audited(req.user!.id, 'graph.edge_remove', 'edge', () => remove_edge(edge_id), () => edge_id);
  res.json({ ok: true });
});
