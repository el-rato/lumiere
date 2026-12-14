import Link from "next/link";
import { signOut } from "@/app/sign-in/actions";
import { getProfile } from "@/lib/auth";
import { Avatar } from "./avatar";
import { UserIcon } from "./icons";
import { ResumePendingAction } from "./list/resume-pending";
import { PopoverAutoClose } from "./popover-auto-close";

const item = "flex min-h-10 w-full items-center rounded-lg px-3 text-left text-[15px] font-semibold hover:bg-surface-2";

/** Reads the session, so it must render inside <Suspense>. */
export async function UserMenu() {
  const profile = await getProfile();

  if (!profile) {
    return (
      <Link href="/sign-in" className="rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-accent-ink">
        Sign in
      </Link>
    );
  }

  const name = profile.username ?? "You";
  return (
    <>
      {/* Finish anything started before sign-in, once the username is set (after /welcome). */}
      {profile.username && <ResumePendingAction />}
      <button
        type="button"
        popoverTarget="user-menu"
        aria-label="Account menu"
        className="hidden rounded-full ring-2 ring-transparent transition hover:ring-line focus-visible:ring-accent md:block"
        style={{ anchorName: "--user-menu" } as React.CSSProperties}
      >
        <Avatar url={profile.avatarUrl} name={name} />
      </button>
      <PopoverAutoClose id="user-menu" />
      {/* Native popover: closes on Escape and outside clicks. Anchored under the avatar where supported. */}
      <div
        id="user-menu"
        popover="auto"
        className="fixed inset-auto top-20 right-4 m-0 w-56 rounded-2xl border border-line glass p-1.5 text-text shadow-2xl"
        style={
          {
            positionAnchor: "--user-menu",
            top: "calc(anchor(bottom) + 8px)",
            right: "anchor(right)",
          } as React.CSSProperties
        }
      >
        <p className="truncate px-3 pt-2 pb-1 text-sm text-muted">Signed in as {name}</p>
        <Link href="/me" className={item}>
          Your profile
        </Link>
        <Link href="/settings" className={item}>
          Settings
        </Link>
        <form action={signOut}>
          <button className={`${item} text-muted hover:text-text`}>Sign out</button>
        </form>
      </div>
    </>
  );
}

/** Phones: your picture at the top left opens your profile (signed out: a person icon that leads to sign-in). Reads the session. */
export async function MobileProfileLink() {
  const profile = await getProfile();
  return (
    <Link
      href="/me"
      aria-label="Your profile"
      className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-text md:hidden"
    >
      {profile ? (
        <Avatar url={profile.avatarUrl} name={profile.username ?? "You"} className="size-9 text-sm" sizes="36px" />
      ) : (
        <UserIcon />
      )}
    </Link>
  );
}

export function MobileProfileFallback() {
  return <div className="size-11 shrink-0 md:hidden" aria-hidden="true" />;
}

export function UserMenuFallback() {
  return <div className="size-10" aria-hidden="true" />;
}
