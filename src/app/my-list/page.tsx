import Link from "next/link";
import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";
import { getUser } from "@/lib/auth";

export const metadata = { title: "My List" };

export default function MyListPage() {
  return (
    <PagePlaceholder title="My List">
      <Suspense fallback="Loading…">
        <MyListBody />
      </Suspense>
    </PagePlaceholder>
  );
}

async function MyListBody() {
  const user = await getUser();
  if (!user) {
    return (
      <>
        <Link href="/sign-in?next=/my-list" className="font-semibold text-accent underline">
          Sign in
        </Link>{" "}
        to start your list.
      </>
    );
  }
  return "Watching · Completed · On Hold · Dropped · Plan to Watch · Watchlists";
}
