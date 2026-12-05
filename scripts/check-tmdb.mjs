// Checks TMDB_READ_ACCESS_TOKEN: `node scripts/check-tmdb.mjs`. Never prints the token.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const token = process.env.TMDB_READ_ACCESS_TOKEN;
if (!token) {
  console.log("TMDB_READ_ACCESS_TOKEN: missing");
  process.exit(1);
}
if (!token.startsWith("eyJ")) console.log("Warning: this doesn't look like the API Read Access Token (should start with eyJ).");

const res = await fetch("https://api.themoviedb.org/3/authentication", {
  headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
});
const body = await res.json().catch(() => ({}));
console.log(res.ok && body.success ? "TMDB: OK, token accepted" : `TMDB: FAILED (${res.status}) ${body.status_message ?? ""}`);
