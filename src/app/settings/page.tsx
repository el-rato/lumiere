import { signOut, signOutEverywhere } from "@/app/sign-in/actions";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PagePlaceholder title="Settings">
        Profile visibility, streaming services, watchlist defaults, download my data, delete account.
      </PagePlaceholder>
      <div className="flex flex-wrap gap-2">
        <form action={signOut}>
          <button className="min-h-11 rounded-xl border border-line bg-surface px-4 font-semibold">Sign out</button>
        </form>
        <form action={signOutEverywhere}>
          <button className="min-h-11 rounded-xl border border-line bg-surface px-4 font-semibold">Sign out everywhere</button>
        </form>
      </div>
    </div>
  );
}
