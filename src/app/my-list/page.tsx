import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ListRow } from "@/components/list/list-row";
import { StatusIcon, STATUS_TONE } from "@/components/list/status";
import { DeleteWatchlistButton, NewWatchlistForm, RemoveFromWatchlistButton } from "@/components/list/watchlist-controls";
import { PosterCard } from "@/components/poster-card";
import { ButtonLink, EmptyState, PageHeader, TabLinks, param } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { LIST_STATUSES, statusLabel, type ListStatus } from "@/lib/list/labels";
import { getListRows, getStatusCounts, getWatchlistItems, getWatchlists } from "@/lib/list/queries";
import { tmdbImage } from "@/lib/tmdb-image";

export const metadata = { title: "My List" };

type Tab = ListStatus | "watchlists";
const TAB_LABEL = (t: Tab) => (t === "watchlists" ? "Watchlists" : statusLabel(t));

export default function MyListPage({ searchParams }: PageProps<"/my-list">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My List" />
      <Suspense fallback={<ListSkeleton />}>
        <MyListBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MyListBody({ searchParams }: Pick<PageProps<"/my-list">, "searchParams">) {
  const user = await getUser();
  if (!user) {
    return (
      <EmptyState title="Sign in to start your list">
        <p className="mb-4">Track what you watch, rate it, and get picks that match your taste.</p>
        <ButtonLink href="/sign-in?next=/my-list">Sign in</ButtonLink>
      </EmptyState>
    );
  }

  const sp = await searchParams;
  const rawTab = param(sp.tab);
  const counts = await getStatusCounts(user.id);
  const tab: Tab =
    rawTab === "watchlists" || LIST_STATUSES.includes(rawTab as ListStatus)
      ? (rawTab as Tab)
      : counts.watching > 0
        ? "watching"
        : "plan_to_watch";
  const listId = Number(param(sp.list));

  const tabs = ([...LIST_STATUSES, "watchlists"] as Tab[]).map((t) => ({
    href: `/my-list?tab=${t}`,
    label: TAB_LABEL(t),
    active: t === tab,
    count: t === "watchlists" ? undefined : counts[t],
    icon:
      t === "watchlists" ? undefined : (
        <span className={STATUS_TONE[t].text}>
          <StatusIcon status={t} className="size-4" />
        </span>
      ),
  }));

  return (
    <>
      <TabLinks label="List sections" tabs={tabs} />
      {tab === "watchlists" ? (
        Number.isInteger(listId) && listId > 0 ? (
          <WatchlistDetail userId={user.id} listId={listId} />
        ) : (
          <WatchlistIndex userId={user.id} />
        )
      ) : (
        <StatusList userId={user.id} status={tab} />
      )}
    </>
  );
}

const EMPTY_HINT: Record<ListStatus, string> = {
  watching: "Shows you start will show up here with a +1 button for each episode.",
  completed: "Movies and shows you've finished will land here.",
  on_hold: "Shows you've paused go here.",
  dropped: "Things you gave up on. No judgment.",
  plan_to_watch: "Save things you want to watch later.",
};

async function StatusList({ userId, status }: { userId: string; status: ListStatus }) {
  const rows = await getListRows(userId, status);
  if (rows.length === 0) {
    return (
      <EmptyState title={`Nothing in ${TAB_LABEL(status)} yet`}>
        <p className="mb-4">{EMPTY_HINT[status]}</p>
        <ButtonLink href="/discover">Find something to watch</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {rows.map((r) => (
        <ListRow key={r.titleId} row={r} />
      ))}
    </ul>
  );
}

async function WatchlistIndex({ userId }: { userId: string }) {
  const lists = await getWatchlists(userId);
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xl">
        <NewWatchlistForm />
      </div>
      {lists.length === 0 ? (
        <EmptyState title="No watchlists yet">
          Make lists like &ldquo;Date night&rdquo; or &ldquo;Watch with Dad&rdquo;. You can add titles from any movie or show
          page.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {lists.map((l) => (
            <li key={l.id}>
              <Link
                href={`/my-list?tab=watchlists&list=${l.id}`}
                className="group flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 hover:border-accent"
              >
                <div className="grid aspect-square grid-cols-2 gap-1 overflow-hidden rounded-xl bg-surface-2">
                  {Array.from({ length: 4 }, (_, i) => {
                    const src = tmdbImage(l.posters[i] ?? null, "w185");
                    return (
                      <div key={i} className="relative bg-surface-2">
                        {src && <Image src={src} alt="" fill sizes="120px" className="object-cover" />}
                      </div>
                    );
                  })}
                </div>
                <span className="truncate font-bold">{l.name}</span>
                <span className="text-sm text-muted">
                  {l.itemCount} title{l.itemCount === 1 ? "" : "s"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function WatchlistDetail({ userId, listId }: { userId: string; listId: number }) {
  const data = await getWatchlistItems(userId, listId);
  if (!data) {
    return <EmptyState title="Watchlist not found">It may have been deleted.</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/my-list?tab=watchlists" className="text-sm font-semibold text-muted hover:text-text">
            ← All watchlists
          </Link>
          <h2 className="text-2xl font-extrabold">{data.list.name}</h2>
        </div>
        <DeleteWatchlistButton id={data.list.id} name={data.list.name} />
      </div>
      {data.items.length === 0 ? (
        <EmptyState title="This watchlist is empty">
          Open any movie or show and use &ldquo;Add to watchlist&rdquo;.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {data.items.map((t) => (
            <li key={t.titleId} className="relative">
              <PosterCard title={t} />
              <RemoveFromWatchlistButton watchlistId={data.list.id} titleId={t.titleId} name={t.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="h-11 animate-pulse rounded-xl bg-surface-2" />
      <div className="grid gap-3 lg:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
