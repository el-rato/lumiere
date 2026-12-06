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
  // The pooler (or the network) silently drops idle connections; reusing one makes a query hang for
  // minutes before the socket errors. So close idle connections quickly, recycle all of them every few
  // minutes, and give up on a connection attempt after 10 seconds.
  const client = postgres(serverEnv().DATABASE_URL, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    // One query at a time per connection. When a page runs more queries at once than `max`, postgres.js
    // otherwise pipelines the extra ones onto busy connections, and the transaction pooler leaves some of
    // them unanswered for good: the page hangs for minutes (seen with 8 parallel queries on a pool of 5).
    max_pipeline: 1,
  });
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
