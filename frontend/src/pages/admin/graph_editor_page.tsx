import { useEffect, useState } from 'react';
import { api, error_message, field_errors } from '../../api/client';
import { invalidate_graph, use_graph } from '../../api/data';
import type { GraphEdge, GraphNode, NodeType } from '../../api/types';
import { Button } from '../../components/ui/button';
import { CheckBox, SelectField, TextField } from '../../components/ui/fields';
import { Icon } from '../../components/ui/icon';
import { Modal, use_confirm } from '../../components/ui/modal';
import { ErrorState, SkeletonRows } from '../../components/ui/states';
import { format_distance, format_duration } from '../../lib/format';
import { GraphCanvas, type EditTool } from '../../map/graph_canvas';
import { use_toast } from '../../state/toast';

const TOOLS: { id: EditTool; label: string; icon: 'cursor' | 'plus' | 'route' }[] = [
  { id: 'select', label: 'Select', icon: 'cursor' },
  { id: 'add_node', label: 'Add Place', icon: 'plus' },
  { id: 'add_edge', label: 'Add Road', icon: 'route' },
];

const TYPE_LABEL: Record<NodeType, string> = { junction: 'Junction', place: 'Place', venue: 'Venue' };

interface NodeDraft {
  id: number | null;
  name: string;
  type: NodeType;
  lat: number;
  lng: number;
}

interface EdgeDraft {
  id: number | null;
  from_node_id: number;
  to_node_id: number;
  road_name: string;
  distance_m: string;
  walk_time_s: string;
  bike_time_s: string;
  drive_time_s: string;
  is_one_way: boolean;
  is_blocked: boolean;
}

const num_or_undefined = (value: string) => (value.trim() === '' ? undefined : Number(value));

export function GraphEditorPage() {
  const graph = use_graph();
  const toast = use_toast();
  const confirm = use_confirm();
  const [tool, set_tool] = useState<EditTool>('select');
  const [node_id, set_node_id] = useState<number | null>(null);
  const [edge_id, set_edge_id] = useState<number | null>(null);
  const [from_id, set_from_id] = useState<number | null>(null);
  const [node_draft, set_node_draft] = useState<NodeDraft | null>(null);
  const [edge_draft, set_edge_draft] = useState<EdgeDraft | null>(null);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState(false);

  useEffect(() => {
    set_from_id(null);
  }, [tool]);

  const data = graph.data;
  const node = data?.nodes.find((item) => item.id === node_id) ?? null;
  const edge = data?.edges.find((item) => item.id === edge_id) ?? null;
  const name_of = (id: number) => data?.nodes.find((item) => item.id === id)?.name ?? `Node ${id}`;

  const refresh = () => {
    invalidate_graph();
    graph.reload();
  };

  const select_node = (id: number) => {
    if (tool === 'add_edge') {
      if (from_id === null) {
        set_from_id(id);
        return;
      }
      if (from_id === id) {
        set_from_id(null);
        return;
      }
      set_errors({});
      set_edge_draft({ id: null, from_node_id: from_id, to_node_id: id, road_name: '', distance_m: '', walk_time_s: '', bike_time_s: '', drive_time_s: '', is_one_way: false, is_blocked: false });
      set_from_id(null);
      return;
    }
    set_node_id(id);
    set_edge_id(null);
  };

  const select_edge = (id: number) => {
    set_edge_id(id);
    set_node_id(null);
  };

  const on_canvas = (lat: number, lng: number) => {
    if (tool === 'add_node') {
      set_errors({});
      set_node_draft({ id: null, name: '', type: 'junction', lat, lng });
    } else {
      set_node_id(null);
      set_edge_id(null);
    }
  };

  const open_node_edit = (item: GraphNode) => {
    set_errors({});
    set_node_draft({ id: item.id, name: item.name, type: item.type, lat: item.lat, lng: item.lng });
  };

  const open_edge_edit = (item: GraphEdge) => {
    set_errors({});
    set_edge_draft({
      id: item.id,
      from_node_id: item.from_node_id,
      to_node_id: item.to_node_id,
      road_name: item.road_name ?? '',
      distance_m: item.distance_m === null ? '' : String(item.distance_m),
      walk_time_s: item.walk_time_s === null ? '' : String(item.walk_time_s),
      bike_time_s: item.bike_time_s === null ? '' : String(item.bike_time_s),
      drive_time_s: item.drive_time_s === null ? '' : String(item.drive_time_s),
      is_one_way: item.is_one_way,
      is_blocked: item.is_blocked,
    });
  };

  const run = async (action: () => Promise<unknown>, success: string, on_fields?: (fields: Record<string, string>) => void) => {
    set_saving(true);
    try {
      await action();
      toast.success(success);
      refresh();
      return true;
    } catch (caught) {
      const fields = field_errors(caught);
      if (on_fields && Object.keys(fields).length > 0) on_fields(fields);
      else toast.error(error_message(caught));
      return false;
    } finally {
      set_saving(false);
    }
  };

  const save_node = async () => {
    if (!node_draft) return;
    if (!node_draft.name.trim()) {
      set_errors({ name: 'Enter a name.' });
      return;
    }
    const body = { name: node_draft.name.trim(), type: node_draft.type, lat: node_draft.lat, lng: node_draft.lng };
    const ok = await run(() => (node_draft.id === null ? api.post('/admin/graph/nodes', body) : api.patch(`/admin/graph/nodes/${node_draft.id}`, body)), node_draft.id === null ? 'Place Added. Connect It With a Road so People Can Reach It.' : 'Place Updated.', set_errors);
    if (ok) set_node_draft(null);
  };

  const save_edge = async () => {
    if (!edge_draft) return;
    const numbers = { distance_m: num_or_undefined(edge_draft.distance_m), walk_time_s: num_or_undefined(edge_draft.walk_time_s), bike_time_s: num_or_undefined(edge_draft.bike_time_s), drive_time_s: num_or_undefined(edge_draft.drive_time_s) };
    const bad = Object.entries(numbers).find(([, value]) => value !== undefined && (!Number.isFinite(value) || value < 0));
    if (bad) {
      set_errors({ [bad[0]]: 'Enter a Number of 0 or More.' });
      return;
    }
    const common = { ...numbers, is_one_way: edge_draft.is_one_way, is_blocked: edge_draft.is_blocked, road_name: edge_draft.road_name.trim() || null };
    const ok = await run(
      () => (edge_draft.id === null ? api.post('/admin/graph/edges', { from_node_id: edge_draft.from_node_id, to_node_id: edge_draft.to_node_id, ...common }) : api.patch(`/admin/graph/edges/${edge_draft.id}`, common)),
      edge_draft.id === null ? 'Road Added.' : 'Road Updated.',
      set_errors,
    );
    if (ok) set_edge_draft(null);
  };

  const toggle_block = (item: GraphEdge) => run(() => api.patch(`/admin/graph/edges/${item.id}`, { is_blocked: !item.is_blocked }), item.is_blocked ? 'Road Reopened. Routes Use It Again.' : 'Road Closed. Routes Avoid It Now.');

  const remove_node = async (item: GraphNode) => {
    const ok = await confirm({ title: `Delete ${item.name}?`, body: 'Roads Connected to It Are Deleted Too. Events Pinned Here Must Be Moved First.', confirm_label: 'Delete Place', danger: true });
    if (ok && (await run(() => api.del(`/admin/graph/nodes/${item.id}`), 'Place Deleted.'))) set_node_id(null);
  };

  const remove_edge = async (item: GraphEdge) => {
    const ok = await confirm({ title: 'Delete This Road?', body: `${name_of(item.from_node_id)} to ${name_of(item.to_node_id)}`, confirm_label: 'Delete Road', danger: true });
    if (ok && (await run(() => api.del(`/admin/graph/edges/${item.id}`), 'Road Deleted.'))) set_edge_id(null);
  };

  if (graph.loading && !data) return <SkeletonRows count={3} height="6rem" />;
  if (graph.error || !data) return <ErrorState error={graph.error} on_retry={graph.reload} title="Could Not Load the Graph" />;

  const hint =
    tool === 'add_node' ? 'Tap an Empty Spot to Place a New Node.' : tool === 'add_edge' ? (from_id === null ? 'Tap the First Place of the Road.' : `Tap the Second Place. Starting From ${name_of(from_id)}.`) : 'Tap a Place or a Road to Edit It. Drag to Pan, Scroll to Zoom.';

  return (
    <div className="graph_editor">
      <div className="graph_editor_stage">
        <div className="graph_toolbar" role="toolbar" aria-label="Graph Tools">
          {TOOLS.map((item) => (
            <button key={item.id} type="button" aria-pressed={tool === item.id} onClick={() => set_tool(item.id)}>
              <Icon name={item.icon} /> {item.label}
            </button>
          ))}
        </div>
        <p className="graph_hint" role="status">
          {hint}
        </p>
        <GraphCanvas
          graph={data}
          label="Graph Editor"
          show_legend={false}
          edit={{ tool, selected_node_id: node_id, selected_edge_id: edge_id, pending_from: from_id, on_node: select_node, on_edge: select_edge, on_canvas }}
        />
      </div>

      <aside className="graph_side stack" aria-label="Selection">
        <p className="muted">
          {data.nodes.length} Places, {data.edges.length} Roads
        </p>
        {node ? (
          <div className="stack">
            <h2>{node.name}</h2>
            <p className="muted">{TYPE_LABEL[node.type]}</p>
            <div className="row row_end">
              <Button icon="edit" onClick={() => open_node_edit(node)}>
                Edit
              </Button>
              <Button variant="danger" icon="trash" onClick={() => remove_node(node)}>
                Delete
              </Button>
            </div>
          </div>
        ) : edge ? (
          <div className="stack">
            <h2>{edge.road_name ?? 'Road'}</h2>
            <p>
              {name_of(edge.from_node_id)} {edge.is_one_way ? 'to' : 'and'} {name_of(edge.to_node_id)}
            </p>
            <dl className="facts">
              <dt>Distance</dt>
              <dd>{format_distance(edge.distance_m)}</dd>
              <dt>Walk</dt>
              <dd>{format_duration(edge.walk_time_s)}</dd>
              <dt>Bike</dt>
              <dd>{format_duration(edge.bike_time_s)}</dd>
              <dt>Drive</dt>
              <dd>{format_duration(edge.drive_time_s)}</dd>
            </dl>
            <div className="row">
              {edge.is_blocked ? <span className="badge badge_error">Closed</span> : null}
              {edge.is_one_way ? <span className="badge">One Way</span> : null}
            </div>
            <div className="row row_end">
              <Button icon="edit" onClick={() => open_edge_edit(edge)}>
                Edit
              </Button>
              <Button icon="block" loading={saving} onClick={() => toggle_block(edge)}>
                {edge.is_blocked ? 'Reopen' : 'Close Road'}
              </Button>
              <Button variant="danger" icon="trash" onClick={() => remove_edge(edge)}>
                Delete
              </Button>
            </div>
          </div>
        ) : (
          <p className="muted">Nothing Selected. Pick a Place or a Road on the Graph.</p>
        )}
      </aside>

      <Modal open={node_draft !== null} title={node_draft?.id === null ? 'Add a Place' : 'Edit Place'} on_close={() => set_node_draft(null)} footer={<><Button onClick={() => set_node_draft(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={save_node}>Save Place</Button></>}>
        {node_draft ? (
          <div className="stack">
            <TextField label="Name" value={node_draft.name} maxLength={80} onChange={(e) => set_node_draft({ ...node_draft, name: e.target.value })} error={errors.name} data-autofocus="" />
            <SelectField label="Type" value={node_draft.type} onChange={(e) => set_node_draft({ ...node_draft, type: e.target.value as NodeType })} error={errors.type}>
              <option value="junction">Junction</option>
              <option value="place">Place</option>
              <option value="venue">Venue</option>
            </SelectField>
          </div>
        ) : null}
      </Modal>

      <Modal open={edge_draft !== null} title={edge_draft?.id === null ? 'Add a Road' : 'Edit Road'} on_close={() => set_edge_draft(null)} footer={<><Button onClick={() => set_edge_draft(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={save_edge}>Save Road</Button></>}>
        {edge_draft ? (
          <div className="stack">
            <p>
              {name_of(edge_draft.from_node_id)} to {name_of(edge_draft.to_node_id)}
            </p>
            <TextField label="Road Name" value={edge_draft.road_name} maxLength={80} onChange={(e) => set_edge_draft({ ...edge_draft, road_name: e.target.value })} error={errors.road_name} />
            <div className="grid_2">
              <TextField label="Distance (M)" type="number" min={0} value={edge_draft.distance_m} onChange={(e) => set_edge_draft({ ...edge_draft, distance_m: e.target.value })} error={errors.distance_m} />
              <TextField label="Walk (S)" type="number" min={0} value={edge_draft.walk_time_s} onChange={(e) => set_edge_draft({ ...edge_draft, walk_time_s: e.target.value })} error={errors.walk_time_s} />
              <TextField label="Bike (S)" type="number" min={0} value={edge_draft.bike_time_s} onChange={(e) => set_edge_draft({ ...edge_draft, bike_time_s: e.target.value })} error={errors.bike_time_s} />
              <TextField label="Drive (S)" type="number" min={0} value={edge_draft.drive_time_s} onChange={(e) => set_edge_draft({ ...edge_draft, drive_time_s: e.target.value })} error={errors.drive_time_s} />
            </div>
            <p className="muted">Leave Distance and Times Empty to Fill Them From the Straight Line Between the Two Places.</p>
            <CheckBox label="One Way (From the First Place to the Second)" checked={edge_draft.is_one_way} onChange={(e) => set_edge_draft({ ...edge_draft, is_one_way: e.target.checked })} />
            <CheckBox label="Closed" checked={edge_draft.is_blocked} onChange={(e) => set_edge_draft({ ...edge_draft, is_blocked: e.target.checked })} />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
