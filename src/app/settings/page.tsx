import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { signOut, signOutEverywhere } from "@/app/sign-in/actions";
import { Tabs } from "@/components/tabs";
import { getProfile, getUser, hasPassword } from "@/lib/auth";
import { REGION_OPTIONS } from "@/lib/regions";
import { DeleteAccountForm, EmailForm, PasswordForm, PreferencesForm, ProfileForm } from "./forms";
import { ProfileImages } from "./profile-images";

export const metadata = { title: "Settings" };

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

const PROVIDER_NAMES: Record<string, string> = { google: "Google", discord: "Discord", email: "Email" };

async function Body({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const [user, profile, params] = await Promise.all([getUser(), getProfile(), searchParams]);
  if (!user || !profile) redirect("/sign-in?next=/settings");
  if (!profile.username) redirect("/welcome?next=/settings");
  const passwordSet = await hasPassword(user.id);
  const providers = [...new Set((user.identities ?? []).map((i) => i.provider))];

  return (
    <>
      {params.updated === "email" && (
        <p role="status" className="rounded-xl border border-st-watching/40 bg-st-watching/10 p-3 text-sm">
          Email confirmed. If you were asked to confirm on both addresses, open the other link too.
        </p>
      )}
      <Tabs
        label="Settings"
        tabs={[
          {
            id: "profile",
            label: "Profile",
            content: (
              <div className="flex flex-col gap-6">
                <Card title="Picture and banner">
                  <ProfileImages
                    username={profile.username}
                    avatarUrl={profile.avatarUrl}
                    bannerUrl={profile.bannerUrl}
                    bannerFocus={profile.bannerFocus}
                  />
                </Card>
                <Card title="About you">
                  <ProfileForm username={profile.username} bio={profile.bio} />
                </Card>
              </div>
            ),
          },
          {
            id: "account",
            label: "Account",
            content: (
              <div className="flex flex-col gap-6">
                <Card title="Email">
                  <EmailForm email={user.email ?? null} />
                </Card>
                <Card title="Password">
                  <PasswordForm hasPassword={passwordSet} />
                </Card>
                <Card title="Ways you sign in">
                  <ul className="flex flex-wrap gap-2">
                    {providers.map((p) => (
                      <li key={p} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-sm font-semibold">
                        {PROVIDER_NAMES[p] ?? p}
                      </li>
                    ))}
                    {passwordSet && (
                      <li className="rounded-full border border-line bg-surface-2 px-3 py-1 text-sm font-semibold">Password</li>
                    )}
                  </ul>
                  <p className="text-sm text-muted">
                    Signing in with Google using the same email as this account lands you here too.
                  </p>
                </Card>
                <Card title="Sessions">
                  <div className="flex flex-wrap gap-2">
                    <form action={signOut}>
                      <button className="min-h-11 rounded-xl border border-line bg-surface-2 px-4 font-semibold hover:border-muted">
                        Sign out
                      </button>
                    </form>
                    <form action={signOutEverywhere}>
                      <button className="min-h-11 rounded-xl border border-line bg-surface-2 px-4 font-semibold hover:border-muted">
                        Sign out on every device
                      </button>
                    </form>
                  </div>
                </Card>
                <Card title="Your data">
                  <p className="text-sm text-muted">
                    A file with everything we keep about you: your list, scores, notes, watchlists, reviews and profile.
                  </p>
                  {/* A plain link: the route sends the file as a download. */}
                  <a
                    href="/download-data"
                    download
                    className="flex min-h-11 w-fit items-center rounded-xl border border-line bg-surface-2 px-4 font-semibold hover:border-muted"
                  >
                    Download your data
                  </a>
                </Card>
                <Card title="Delete account">
                  <DeleteAccountForm username={profile.username} />
                </Card>
              </div>
            ),
          },
          {
            id: "preferences",
            label: "Preferences",
            content: (
              <Card title="Preferences">
                <PreferencesForm
                  visibility={profile.visibility}
                  region={profile.region}
                  autoPlan={profile.autoPlanOnWatchlistAdd}
                  regions={REGION_OPTIONS}
                />
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}
