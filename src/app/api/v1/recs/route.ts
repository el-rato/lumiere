import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db, schema } from "@/db";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { getRecs } from "@/lib/recs/engine";

/** GET: the user's picks (For you, Because you liked X, What to watch tonight). Separate from /home so Home never waits on them. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const [profile] = await db
      .select({ region: schema.profiles.region })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, auth.user.id))
      .limit(1);
    return json(await getRecs(auth.user.id, profile?.region ?? "US"));
  });
}
