import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  // Only manage our own tables; Supabase owns auth, storage, etc.
  schemaFilter: ["public"],
  entities: { roles: { provider: "supabase" } },
  dbCredentials: {
    // Migrations use the direct / session-mode connection, not the transaction pooler.
    url: process.env.DIRECT_URL ?? "",
  },
  strict: true,
  verbose: true,
});
