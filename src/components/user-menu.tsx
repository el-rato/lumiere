import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { UserIcon } from "./icons";

/** Reads the session, so it must render inside <Suspense>. */
export async function UserMenu() {
  const profile = await getProfile();

  if (!profile) {
    return (
      <Link href="/sign-in" className="rounded-lg bg-accent px-4 py-2 text-[15px] font-bold text-accent-ink">
        Sign in
      </Link>
    );
  }

  return (
    <Link
      href="/me"
      aria-label="Your profile"
      className="hidden size-10 place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-text md:grid"
    >
      <UserIcon />
    </Link>
  );
}

export function UserMenuFallback() {
  return <div className="size-10" aria-hidden="true" />;
}
