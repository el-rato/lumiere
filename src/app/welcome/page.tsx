import { Suspense } from "react";
import { safeNextPath } from "@/lib/auth";
import { UsernameForm } from "./username-form";

export const metadata = { title: "Pick a username" };

/** First sign-in: pick a username. (The proxy sends signed-out visitors to /sign-in.) */
export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Welcome!</h1>
        <p className="text-muted">Pick a username so friends can find your list.</p>
      </div>
      <Suspense fallback={<UsernameForm next="/" />}>
        <FormFromParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FormFromParams({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const { next } = await searchParams;
  return <UsernameForm next={safeNextPath(typeof next === "string" ? next : null)} />;
}
