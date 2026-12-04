import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { serverEnv } from "@/env";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;

declare global {
  // Reuse one connection pool across hot reloads in development.
  var __mmlDb: Db | undefined;
}

function createDb(): Db {
  // DATABASE_URL is Supabase's transaction pooler (port 6543), which doesn't support prepared statements.
  const client = postgres(serverEnv().DATABASE_URL, { prepare: false, max: 5 });
  return drizzle(client, { schema });
}

/** Created on first use, so importing this module (e.g. during `next build`) needs no env vars. */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    globalThis.__mmlDb ??= createDb();
    const value = Reflect.get(globalThis.__mmlDb, prop);
    return typeof value === "function" ? value.bind(globalThis.__mmlDb) : value;
  },
});

export { schema };
