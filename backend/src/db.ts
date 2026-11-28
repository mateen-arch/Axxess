import { Pool } from 'pg';
import path from 'path';
import dotenv from 'dotenv';
import { AsyncLocalStorage } from 'async_hooks';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL || 'postgresql://localhost:5432/axxess';
const isProduction = process.env.NODE_ENV === 'production';
const isInternalRailway = connectionString.includes('railway.internal') || connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

export const pool = new Pool({
  connectionString,
  ssl: isProduction && !isInternalRailway ? { rejectUnauthorized: false } : undefined,
});

export interface TenantDatabaseContext {
  organizationId?: string;
  platformAdmin?: boolean;
}

const tenantContext = new AsyncLocalStorage<TenantDatabaseContext>();
let tenantSchemaReady: Promise<void> = Promise.resolve();
let tenantRuntimeRoleReady = false;

export function withTenantDatabaseContext<T>(context: TenantDatabaseContext, callback: () => T): T {
  return tenantContext.run(context, callback);
}

export function setTenantSchemaReady(ready: Promise<void>) {
  tenantSchemaReady = ready;
}

export function setTenantRuntimeRoleReady(ready: boolean) {
  tenantRuntimeRoleReady = ready;
}

export async function waitForTenantSchema() {
  await tenantSchemaReady;
}

// Run every request query with its tenant marker in a transaction. The marker is
// transaction-local, so pooled connections never retain one request's agency.
const originalPoolQuery = pool.query.bind(pool);
(pool as any).query = async (query: any, values?: any, callback?: any) => {
  const context = tenantContext.getStore();
  if (!context) return originalPoolQuery(query, values, callback);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (tenantRuntimeRoleReady) await client.query('SET LOCAL ROLE careorbit_tenant_runtime');
    await client.query("SELECT set_config('careorbit.organization_id', $1, true), set_config('careorbit.platform_admin', $2, true)", [context.organizationId || '', context.platformAdmin ? 'true' : 'false']);
    const result = await client.query(query, values);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* connection may already be aborted */ }
    throw error;
  } finally {
    client.release();
  }
};

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err);
});
