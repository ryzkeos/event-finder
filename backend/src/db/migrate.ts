import { db } from './connection.js';
import { apply_schema } from './schema.js';

apply_schema(db);
console.log('schema applied');
db.close();
