import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Inbox as InboxIcon, Lock } from "lucide-react";
import { ItemArt, KindBadge } from "@/components/item-tag";
import { formatDay, timeAgo } from "@/lib/format";
import { loginHref } from "@/lib/redirect";
import { getViewer } from "@/lib/session";
import { itemsByOwner, matchesFor, threadsForUser } from "@/lib/store";
import { staggerStyle } from "@/lib/style";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage() {
  const viewer = await getViewer();
  if (!viewer) redirect(loginHref("/inbox"));
  const threads = threadsForUser(viewer.id);
  const posts = itemsByOwner(viewer.id);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10">
      <h1 className="font-wide animate-rise text-3xl font-extrabold tracking-tight sm:text-4xl">Inbox</h1>
      <p className="animate-rise mt-2 flex items-center gap-2 text-ink-2" style={{ animationDelay: "80ms" }}>
        <Lock className="size-4 shrink-0" aria-hidden />
        Private conversations about lost and found items. Only you and the other person can read them.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="conversations">
          <h2 id="conversations" className="mb-4 text-lg font-semibold">
            Conversations
          </h2>
          {threads.length > 0 ? (
            <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
              {threads.map((thread, index) => (
                <li key={thread.id} className="animate-rise border-b border-line last:border-b-0" style={staggerStyle(index)}>
                  <Link href={`/inbox/${thread.id}`} className="flex items-center gap-4 p-4 transition-colors hover:bg-surface-2">
                    <span className="size-14 shrink-0 overflow-hidden rounded-xl">
                      <ItemArt item={thread.item} iconClassName="size-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate ${thread.unread > 0 ? "font-bold" : "font-semibold"}`}>{thread.otherName}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(thread.lastAt)}</span>
                      </span>
                      <span className="block truncate text-sm text-muted">About: {thread.item.title}</span>
                      <span className={`mt-0.5 block truncate text-sm ${thread.unread > 0 ? "font-medium text-ink" : "text-ink-2"}`}>
                        {thread.lastMine ? "You: " : ""}
                        {thread.lastBody}
                      </span>
                    </span>
                    {thread.unread > 0 ? (
                      <span className="grid min-w-6 shrink-0 place-items-center rounded-full bg-lost px-1.5 text-xs font-bold text-white">
                        {thread.unread}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
              <InboxIcon className="mx-auto size-9 text-muted" aria-hidden />
              <p className="mt-3 font-semibold">No conversations yet</p>
              <p className="mt-1 text-ink-2">
                When you tap “This is mine” or “I found this” on a post, or someone replies to yours, the chat shows up here.
              </p>
              <Link href="/" className="btn btn-ink mt-5">
                Browse the board
              </Link>
            </div>
          )}
        </section>

        <section aria-labelledby="your-posts">
          <h2 id="your-posts" className="mb-4 text-lg font-semibold">
            Your posts
          </h2>
          {posts.length > 0 ? (
            <ul className="space-y-3">
              {posts.map((item, index) => {
                const matchCount = item.status === "active" ? matchesFor(item).length : 0;
                return (
                  <li key={item.id} className="animate-rise" style={staggerStyle(index)}>
                    <Link
                      href={`/items/${item.id}`}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-line-strong"
                    >
                      <span className="size-12 shrink-0 overflow-hidden rounded-lg">
                        <ItemArt item={item} iconClassName="size-5" className={item.status === "returned" ? "grayscale" : ""} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{item.title}</span>
                        <span className="block truncate text-sm text-muted">
                          {item.status === "returned"
                            ? "Returned"
                            : matchCount > 0
                              ? `${matchCount} possible ${matchCount === 1 ? "match" : "matches"}`
                              : `Posted ${formatDay(item.happenedOn).toLowerCase()}`}
                        </span>
                      </span>
                      <KindBadge kind={item.kind} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-line-strong p-6 text-ink-2">
              You haven&apos;t posted anything.{" "}
              <Link href="/post" className="font-semibold text-ink underline">
                Post an item
              </Link>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
