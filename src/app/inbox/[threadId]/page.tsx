import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ChatComposer, ChatLog, LiveRefresh } from "@/components/chat";
import { MarkReturnedButton } from "@/components/item-actions";
import { ItemArt, KindBadge } from "@/components/item-tag";
import { loginHref } from "@/lib/redirect";
import { getViewer } from "@/lib/session";
import { getThreadForUser, listMessages, markRead } from "@/lib/store";

export const metadata: Metadata = { title: "Conversation" };

export default async function ThreadPage({ params }: PageProps<"/inbox/[threadId]">) {
  const { threadId } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(loginHref(`/inbox/${threadId}`));
  // Only the two people in a conversation can open it; everyone else gets a 404.
  const thread = getThreadForUser(threadId, viewer.id);
  if (!thread) notFound();

  markRead(thread.id, viewer.id);
  const messages = listMessages(thread.id);
  const isPoster = viewer.id === thread.item.ownerId;
  const otherName = isPoster ? thread.starterName : thread.item.ownerName;
  const { item } = thread;

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 pt-6 sm:px-6 sm:pt-8">
      <LiveRefresh />
      <Link href="/inbox" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Inbox
      </Link>

      <header className="animate-rise mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <Link href={`/items/${item.id}`} className="flex min-w-0 items-center gap-3 sm:flex-1">
          <span className="size-14 shrink-0 overflow-hidden rounded-xl">
            <ItemArt item={item} iconClassName="size-6" className={item.status === "returned" ? "grayscale" : ""} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <KindBadge kind={item.kind} className="text-[0.7rem]" />
              {item.status === "returned" ? <span className="text-xs font-bold text-muted">Returned</span> : null}
            </span>
            <span className="mt-0.5 block truncate font-semibold">{item.title}</span>
            <span className="block truncate text-sm text-muted">Talking with {otherName}</span>
          </span>
        </Link>
        {isPoster && item.status === "active" ? <MarkReturnedButton itemId={item.id} compact /> : null}
      </header>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Only you and {otherName} can read this. To hand it over, meet somewhere public like the school office or the main gate.
      </p>

      <ChatLog messages={messages} viewerId={viewer.id} otherName={otherName} />
      <ChatComposer threadId={thread.id} />
    </div>
  );
}
