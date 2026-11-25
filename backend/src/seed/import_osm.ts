import path from 'node:path';
import { db } from '../db/connection.js';
import { apply_schema } from '../db/schema.js';
import { insert_region, read_region } from './osm_graph.js';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const file = arg('file');
if (!file) {
  console.error('usage: npm run import_osm -- --file path/to/export.json [--region "Region name"]');
  process.exit(1);
}

apply_schema(db);
const region = read_region(path.resolve(file), arg('region'));
const exists = db.prepare('SELECT COUNT(*) AS total FROM node WHERE region = ?').get(region.region) as { total: number };
if (exists.total > 0) {
  console.error(`region "${region.region}" already exists. pick another --region name, or run seed:reset to rebuild everything.`);
  process.exit(1);
}

db.transaction(() => insert_region(db, region))();
console.log(`added region "${region.region}": ${region.graph.nodes.length} nodes, ${region.graph.edges.length} edges (${region.graph.stats.dropped_islands} disconnected pieces dropped)`);
console.log('restart the backend so it loads the new roads.');
db.close();
