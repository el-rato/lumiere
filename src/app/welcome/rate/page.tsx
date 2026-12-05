import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/lib/auth";
import { getScoredCount, getStarterTitles } from "@/lib/recs/starter";
import { StarterGrid } from "./starter-grid";

export const metadata = { title: "Rate a few titles" };

/** Getting started: rate titles you've seen so picks have something to go on. Skippable, and reachable again from Home. */
export default function RatePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Rate a few you&apos;ve seen</h1>
        <p className="max-w-2xl text-muted">
          About 10 is plenty. Your scores shape the picks on your Home page, and each one goes on your list as watched.
          Skip any you haven&apos;t seen.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
        <Body />
      </Suspense>
    </div>
  );
}

async function Body() {
  const user = await getUser();
  if (!user) redirect("/sign-in?next=/welcome/rate");
  const [titles, scored] = await Promise.all([getStarterTitles(user.id), getScoredCount(user.id)]);
  return <StarterGrid titles={titles} alreadyScored={scored} />;
}
