import Link from "next/link";
import { Suspense } from "react";
import { safeNextPath } from "@/lib/auth";
import { signInWithProvider } from "./actions";
import { EmailSignIn } from "./email-sign-in";
import { PendingNote } from "./pending-note";

export const metadata = { title: "Sign in" };

/**
 * Discord sign-in is hidden until it's switched on in Supabase (Authentication > Sign In / Providers).
 * The Android app has the same switch (`showDiscord` in mobile/lib/screens/sign_in.dart): flip both.
 */
const SHOW_DISCORD = false;

const ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work or has expired. Try again.",
  provider: "Couldn't start sign-in. Try again.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Sign in</h1>
        <p className="text-muted">Save your list, rate what you watch and get picks made for you.</p>
      </div>
      <PendingNote />
      <Suspense fallback={<Forms next="/" />}>
        <FormsFromParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FormsFromParams({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  return <Forms next={next} error={error} />;
}

function Forms({ next, error }: { next: string; error?: string }) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-xl border border-accent p-3 text-sm">
          {error}
        </p>
      )}
      <form action={signInWithProvider} className="flex flex-col gap-2">
        <input type="hidden" name="next" value={next} />
        <button name="provider" value="google" className="min-h-11 rounded-full bg-accent font-semibold text-accent-ink">
          Continue with Google
        </button>
        {SHOW_DISCORD && (
          <button name="provider" value="discord" className="min-h-11 rounded-full bg-accent font-semibold text-accent-ink">
            Continue with Discord
          </button>
        )}
      </form>
      <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      <EmailSignIn next={next} />
      <p className="text-sm text-muted">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline hover:text-text">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-text">
          privacy policy
        </Link>
        .
      </p>
    </>
  );
}
