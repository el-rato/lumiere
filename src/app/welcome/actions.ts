"use server";

import { redirect } from "next/navigation";
import { requireUser, safeNextPath } from "@/lib/auth";
import * as settings from "@/lib/settings/mutations";

export type UsernameState = { error?: string };

export async function setUsername(_prev: UsernameState, formData: FormData): Promise<UsernameState> {
  const user = await requireUser();
  const result = await settings.setUsername(user.id, formData.get("username"));
  if (result.error) return { error: result.error };
  // Signing up from the home page: rate a few titles first, so Home has picks. Anywhere else: carry on there.
  const next = safeNextPath(formData.get("next")?.toString());
  redirect(next === "/" ? "/welcome/rate" : next);
}
