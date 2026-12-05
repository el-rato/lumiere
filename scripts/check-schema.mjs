// Read-only check that migrations are applied: `node scripts/check-schema.mjs`.
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });
const sql = postgres(process.env.DIRECT_URL, { max: 1, connect_timeout: 10 });

try {
  const tables = await sql`
    select c.relname as name, c.relrowsecurity as rls,
           (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)::int as policies
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' order by 1`;
  console.log(`public tables: ${tables.length}`);
  const noRls = tables.filter((t) => !t.rls).map((t) => t.name);
  const withPolicies = tables.filter((t) => t.policies > 0).map((t) => t.name);
  console.log(`RLS off: ${noRls.length ? noRls.join(", ") : "none"}`);
  console.log(`tables with policies: ${withPolicies.length ? withPolicies.join(", ") : "none"}`);

  const ext = await sql`select extname from pg_extension where extname in ('vector', 'pg_trgm') order by 1`;
  console.log(`extensions: ${ext.map((e) => e.extname).join(", ") || "none"}`);

  const trig = await sql`select tgname from pg_trigger where tgname = 'on_auth_user_created'`;
  console.log(`new-user trigger: ${trig.length ? "present" : "MISSING"}`);

  const migrations = await sql`select count(*)::int as n from drizzle.__drizzle_migrations`;
  console.log(`migrations recorded: ${migrations[0].n}`);

  const [p] = await sql`select count(*)::int as total, count(username)::int as named from public.profiles`;
  console.log(`profiles: ${p.total} (${p.named} with a username)`);
} finally {
  await sql.end();
}
