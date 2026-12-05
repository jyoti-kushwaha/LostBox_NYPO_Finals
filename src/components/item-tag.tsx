import Link from "next/link";
import { CalendarDays, MapPin, Sparkles } from "lucide-react";
import { formatDay } from "@/lib/format";
import { staggerStyle } from "@/lib/style";
import { CategoryIcon } from "./category-icon";

export interface TagItem {
  id: string;
  num: number;
  kind: "lost" | "found";
  title: string;
  category: string;
  spot: string;
  address: string;
  happenedOn: string;
  photo: string | null;
  status?: "active" | "returned";
}

export function KindBadge({ kind, className = "" }: { kind: "lost" | "found"; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[0.8rem] font-bold text-white ${
        kind === "lost" ? "bg-lost" : "bg-found"
      } ${className}`}
    >
      {kind === "lost" ? "Lost" : "Found"}
    </span>
  );
}

export function ItemArt({
  item,
  className = "",
  iconClassName = "size-14",
}: {
  item: Pick<TagItem, "kind" | "photo" | "category" | "title">;
  className?: string;
  iconClassName?: string;
}) {
  if (item.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos are served by our own route with immutable caching
      <img
        src={`/api/photos/${item.photo}`}
        alt={item.title}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`grid h-full w-full place-items-center ${
        item.kind === "lost" ? "bg-lost-soft text-lost-ink" : "bg-found-soft text-found-ink"
      } ${className}`}
    >
      <CategoryIcon category={item.category} className={`${iconClassName} opacity-90`} />
    </div>
  );
}

export function ItemTag({
  item,
  index = 0,
  matchCount = 0,
}: {
  item: TagItem;
  index?: number;
  matchCount?: number;
}) {
  const returned = item.status === "returned";
  return (
    <li
      className={`animate-drop ${item.kind === "lost" ? "accent-lost" : "accent-found"}`}
      style={staggerStyle(index)}
    >
      <Link
        href={`/items/${item.id}`}
        className="tag-wrap block rounded-b-2xl focus-visible:outline-offset-4"
      >
        <article className="tag flex h-full flex-col rounded-b-2xl px-5 pb-5 pt-3">
          <header className="flex h-8 items-center">
            <KindBadge kind={item.kind} />
          </header>
          <div className="relative mt-3 aspect-[16/10] overflow-hidden rounded-xl min-[520px]:aspect-[4/3]">
            <ItemArt item={item} className={returned ? "grayscale" : ""} />
            {matchCount > 0 && !returned ? (
              <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-match px-2 py-0.5 text-[11px] font-bold text-[#2b2100]">
                <Sparkles className="size-3" aria-hidden />
                {matchCount === 1 ? "Match" : `${matchCount} matches`}
              </span>
            ) : null}
            {returned ? (
              <span className="absolute inset-0 grid place-items-center bg-surface/40">
                <span className="stamp bg-surface/80 text-ink">Returned</span>
              </span>
            ) : null}
          </div>
          <h3 className="mt-4 line-clamp-2 font-semibold leading-snug">{item.title}</h3>
          <dl className="mt-2 space-y-1.5 text-sm text-ink-2">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Where</dt>
              <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
              <dd className="truncate">
                {item.spot}
                {item.address ? <span className="text-muted">, {item.address.split(",")[0]}</span> : null}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">When</dt>
              <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
              <dd>
                {item.kind === "lost" ? "Lost" : "Found"} {formatDay(item.happenedOn).toLowerCase()}
              </dd>
            </div>
          </dl>
        </article>
      </Link>
    </li>
  );
}
