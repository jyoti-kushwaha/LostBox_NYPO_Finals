import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, ExternalLink, Lock, MapPin, MessagesSquare, Sparkles, Tag, UserRound } from "lucide-react";
import { ContactForm, MarkReturnedButton } from "@/components/item-actions";
import { ItemArt, KindBadge } from "@/components/item-tag";
import { PinMap } from "@/components/location-map";
import { MatchCard } from "@/components/match-card";
import { categoryLabel } from "@/lib/categories";
import { formatDay, tagNumber, timeAgo } from "@/lib/format";
import { loginHref } from "@/lib/redirect";
import { getViewer } from "@/lib/session";
import { findThreadId, getItem, matchesFor, threadCountForItem } from "@/lib/store";

export async function generateMetadata({ params }: PageProps<"/items/[id]">): Promise<Metadata> {
  const { id } = await params;
  const item = getItem(id);
  return { title: item ? `${item.kind === "lost" ? "Lost" : "Found"}: ${item.title}` : "Item not found" };
}

export default async function ItemPage({ params, searchParams }: PageProps<"/items/[id]">) {
  const { id } = await params;
  const { posted } = await searchParams;
  const item = getItem(id);
  if (!item) notFound();

  const viewer = await getViewer();
  const isOwner = viewer?.id === item.ownerId;
  const threadId = viewer && !isOwner ? findThreadId(item.id, viewer.id) : null;
  const matches = item.status === "active" ? matchesFor(item) : [];
  const conversations = isOwner ? threadCountForItem(item.id) : 0;
  const returned = item.status === "returned";
  const accent = item.kind === "lost" ? "accent-lost" : "accent-found";

  const facts = [
    { icon: MapPin, label: item.kind === "lost" ? "Last seen" : "Found at", value: item.spot },
    ...(item.address ? [{ icon: Building2, label: "Address", value: item.address }] : []),
    {
      icon: CalendarDays,
      label: item.kind === "lost" ? "Lost" : "Found",
      value: `${formatDay(item.happenedOn)} (${item.happenedOn.split("-").reverse().join("/")})`,
    },
    { icon: Tag, label: "Category", value: categoryLabel(item.category) },
    { icon: UserRound, label: "Posted by", value: `${item.ownerName}, ${timeAgo(item.createdAt)}` },
  ];

  return (
    <div className={`mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8 ${accent}`}>
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Back to the board
      </Link>

      {posted && isOwner ? (
        <div className="animate-pop mt-5 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-match-ink" aria-hidden />
          <p>
            <span className="font-semibold">Your post is on the board.</span>{" "}
            {matches.length > 0
              ? `We spotted ${matches.length} possible ${matches.length === 1 ? "match" : "matches"} below.`
              : "We'll show possible matches here as people post."}{" "}
            Replies arrive in your <Link href="/inbox" className="font-semibold underline">inbox</Link>.
          </p>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
        {/* Stays in view on wide screens while the details column scrolls past. */}
        <div className="tag-wrap animate-drop self-start lg:sticky lg:top-24">
          <div className="tag rounded-b-3xl p-4 pt-3 sm:p-5 sm:pt-3">
            <div className="flex h-8 items-center justify-between">
              <KindBadge kind={item.kind} />
              <span className="font-narrow text-sm font-semibold tabular-nums text-muted">{tagNumber(item.num)}</span>
            </div>
            <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-2xl sm:aspect-[4/3]">
              <ItemArt item={item} iconClassName="size-24" className={returned ? "grayscale" : ""} />
              {returned ? (
                <span className="absolute inset-0 grid place-items-center bg-surface/30">
                  <span className="stamp animate-stamp bg-surface/85 text-3xl text-ink">Returned</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="animate-rise" style={{ animationDelay: "120ms" }}>
          <h1 className="font-wide text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{item.title}</h1>
          <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
            {facts.map((fact) => (
              <div key={fact.label} className="flex items-center gap-3 px-4 py-3">
                <fact.icon className="size-[18px] shrink-0 text-muted" aria-hidden />
                <dt className="w-24 shrink-0 text-sm text-muted">{fact.label}</dt>
                <dd className="min-w-0 font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {item.lat !== null && item.lng !== null ? (
            <div className="mt-5 space-y-2">
              <PinMap pin={{ lat: item.lat, lng: item.lng }} label={`Map pin at ${item.spot}`} />
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${item.lat},${item.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"
              >
                <ExternalLink className="size-4" aria-hidden />
                Open in Google Maps
              </a>
            </div>
          ) : null}
          {item.description ? (
            <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-ink-2">{item.description}</p>
          ) : null}

          <div className="mt-7">
            {returned ? (
              <p className="rounded-2xl bg-match-soft p-4 font-medium text-match-ink">
                Back with its owner{item.returnedAt ? `, ${timeAgo(item.returnedAt)}` : ""}. Thanks to everyone who helped.
              </p>
            ) : isOwner ? (
              <div className="space-y-3">
                <p className="text-ink-2">
                  This is your post.{" "}
                  {conversations > 0 ? (
                    <Link href="/inbox" className="font-semibold text-ink underline">
                      {conversations} {conversations === 1 ? "person has" : "people have"} messaged you
                    </Link>
                  ) : (
                    "Nobody has messaged yet."
                  )}
                </p>
                <MarkReturnedButton itemId={item.id} />
              </div>
            ) : threadId ? (
              <Link href={`/inbox/${threadId}`} className="btn btn-accent h-13 w-full text-base">
                <MessagesSquare className="size-5" aria-hidden />
                Open your conversation
              </Link>
            ) : viewer ? (
              <ContactForm itemId={item.id} kind={item.kind} />
            ) : (
              <Link href={loginHref(`/items/${item.id}`)} className="btn btn-accent h-13 w-full text-base">
                <MessagesSquare className="size-5" aria-hidden />
                Log in to {item.kind === "found" ? "claim it" : "reply"}
              </Link>
            )}
            <p className="mt-4 flex items-start gap-2 text-sm text-muted">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
              Messages are private between the two of you. Phone numbers and emails are never shown here.
            </p>
          </div>
        </div>
      </div>

      {!returned ? (
        <section className="mt-14 lg:mt-20" aria-labelledby="matches">
          <h2 id="matches" className="font-wide flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <Sparkles className="size-6 text-match-ink" aria-hidden />
            Possible matches
          </h2>
          <p className="mt-1 text-ink-2">
            {item.kind === "lost" ? "Found" : "Lost"} posts that share words, colour, place or timing with this one.
          </p>
          {matches.length > 0 ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {matches.map((match, index) => (
                <MatchCard key={match.item.id} match={match} index={index} />
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-line-strong p-6 text-ink-2">
              No matches yet. New posts are checked against this one automatically.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
