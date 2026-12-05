// Runs a scheduled job against a running app, the same way pg_cron will.
//   npm run job -- import-lists            (needs `npm run dev` running)
//   npm run job -- refresh-airing https://your-site.vercel.app
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const [job, base = "http://localhost:3000"] = process.argv.slice(2);
if (!job) {
  console.log("Usage: npm run job -- <import-lists|refresh-airing|refresh-stale|refresh-ratings|seed-rankings|rebuild-rankings> [base-url]");
  process.exit(1);
}

const started = Date.now();
const res = await fetch(`${base}/api/cron/${job}`, {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
}).catch((e) => {
  console.log(`Couldn't reach ${base}. Is the app running? (${e.cause?.code ?? e.message})`);
  process.exit(1);
});
const body = await res.text();
console.log(`${res.status} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
try {
  console.log(JSON.stringify(JSON.parse(body), null, 2));
} catch {
  console.log(body.slice(0, 2000));
}
