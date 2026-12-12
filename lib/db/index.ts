import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

function createDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Missing required environment variable: DATABASE_URL");

  // postgres.js uses TCP — reliable in all Node.js environments (no fetch dependency)
  // max:1 keeps connection count low for serverless (each instance gets one connection)
  const client = postgres(databaseUrl, { max: 1, ssl: "require" });
  return drizzle(client, { schema });
}

// Singleton — reused across requests in the same serverless instance
let _db: ReturnType<typeof createDb> | null = null;

export function getDb() {
  if (!_db) _db = createDb();
  return _db;
}

export type Db = ReturnType<typeof getDb>;
