import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function ProfilePage({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<PagePlaceholder title="Profile" />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/u/[username]">, "params">) {
  const { username } = await params;
  return (
    <PagePlaceholder title={decodeURIComponent(username)}>
      Stats, favorites, public list and public watchlists.
    </PagePlaceholder>
  );
}
