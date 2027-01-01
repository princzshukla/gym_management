import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __gymflowDb?: Database };

function createDb(): Database {
  const connectionString =
    process.env.DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/gymdb";
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  return drizzlePg(pool, { schema });
}

export const db: Database = globalForDb.__gymflowDb ?? createDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__gymflowDb = db;
}
