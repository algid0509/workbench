import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var workbenchPool: Pool | undefined;
}

export function getPool() {
  if (!globalThis.workbenchPool) {
    const connectionString = process.env.DATABASE_URL;
    globalThis.workbenchPool = connectionString
      ? new Pool({ connectionString })
      : new Pool({ host: process.env.PGHOST || "db", port: Number(process.env.PGPORT || 5432), database: process.env.PGDATABASE || "workbench", user: process.env.PGUSER || "workbench", password: process.env.PGPASSWORD || "change-this-password" });
  }
  return globalThis.workbenchPool;
}

let schemaReady: Promise<void> | null = null;

export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = getPool().query(`
      CREATE TABLE IF NOT EXISTS workbench_users (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS workbench_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES workbench_users(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE IF NOT EXISTS workbench_state (
        user_id INTEGER PRIMARY KEY REFERENCES workbench_users(id) ON DELETE CASCADE,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `).then(() => undefined);
  }
  return schemaReady;
}
