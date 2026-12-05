// Read-only connection test: `node scripts/check-db.mjs`. Changes nothing in the database.
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });

for (const name of ["DATABASE_URL", "DIRECT_URL"]) {
  const url = process.env[name];
  if (!url) {
    console.log(`${name}: missing`);
    continue;
  }
  const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 10 });
  try {
    const [row] = await sql`select current_user as user, version() as version`;
    console.log(`${name}: OK (${row.user}, ${row.version.split(" ").slice(0, 2).join(" ")})`);
  } catch (e) {
    console.log(`${name}: FAILED - ${e.message}`);
  } finally {
    await sql.end();
  }
}
