import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env['SQL_HOST']?.trim() || process.env['DATABASE_URL']?.trim());
}

export const createPool = () => {
  if (!global._postgresPool) {
    const sqlHost = process.env['SQL_HOST']?.trim();
    const databaseUrl = process.env['DATABASE_URL']?.trim();

    if (sqlHost) {
      global._postgresPool = new Pool({
        host: sqlHost,
        user: process.env['SQL_USER'],
        password: process.env['SQL_PASSWORD'],
        database: process.env['SQL_DB_NAME'],
        ssl: process.env['SQL_SSL'] === 'true' ? { rejectUnauthorized: false } : false,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else if (databaseUrl) {
      global._postgresPool = new Pool({
        connectionString: databaseUrl,
        ssl: process.env['PGSSLMODE'] === 'disable' ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      global._postgresPool = new Pool({
        max: 1,
        connectionTimeoutMillis: 2000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
