import type { NextRequest } from "next/server";
import { apiAuth, handle, json, result, signedOut } from "@/lib/api/server";
import { MAX_IMAGE_BYTES, removeProfileImage, uploadProfileImage } from "@/lib/settings/mutations";

/**
 * Profile picture and banner. POST multipart form: kind (avatar|banner), file,
 * focus (banner only, 0–100). The app resizes pictures before sending them; the
 * server checks the file's signature and uploads it with the user's own token.
 * DELETE ?kind=avatar|banner removes one.
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 64 * 1024) {
      return json({ ok: false, message: "That picture is too big. Try one under 3 MB." }, 413);
    }
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : null;
    const r = await uploadProfileImage(auth.user.id, auth.supabase, { kind: form?.get("kind"), bytes, focus: form?.get("focus") });
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}

export async function DELETE(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const r = await removeProfileImage(auth.user.id, auth.supabase, request.nextUrl.searchParams.get("kind"));
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
