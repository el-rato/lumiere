import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { UserIcon } from "./icons";
import { ResumePendingAction } from "./list/resume-pending";

/** Reads the session, so it must render inside <Suspense>. */
export async function UserMenu() {
  const profile = await getProfile();

  if (!profile) {
    return (
      <Link
        href="/sign-in"
        className="rounded-lg bg-accent px-4 py-2 text-[15px] font-bold text-accent-ink"
      >
        Sign in
      </Link>
    );
  }

  return (
    <>
      {/* Finish anything started before sign-in, once the username is set (after /welcome). */}
      {profile.username && <ResumePendingAction />}
      <Link
        href="/me"
        aria-label="Your profile"
        className="hidden size-10 place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-text md:grid"
      >
        <UserIcon />
      </Link>
    </>
  );
}

export function UserMenuFallback() {
  return <div className="size-10" aria-hidden="true" />;
}
