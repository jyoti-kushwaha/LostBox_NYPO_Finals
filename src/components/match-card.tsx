import Link from "next/link";
import { formatDay } from "@/lib/format";
import type { MatchResult } from "@/lib/matching";
import type { Item } from "@/lib/store";
import { staggerStyle } from "@/lib/style";
import { ItemArt, KindBadge } from "./item-tag";

const STRENGTH = { strong: "Strong match", likely: "Likely match", possible: "Possible match" } as const;

export function MatchCard({ match, index }: { match: MatchResult<Item>; index: number }) {
  const { item } = match;
  return (
    <li className="animate-rise" style={staggerStyle(index)}>
      <Link
        href={`/items/${item.id}`}
        className="group flex gap-4 rounded-2xl border border-line bg-surface p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong sm:p-4"
      >
        <span className="size-24 shrink-0 overflow-hidden rounded-xl sm:size-28">
          <ItemArt item={item} iconClassName="size-10" className="transition-transform duration-500 group-hover:scale-105" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <KindBadge kind={item.kind} />
            <span
              className={`rounded-md px-2 py-0.5 text-[0.8rem] font-bold ${
                match.strength === "strong" ? "bg-match text-[#2b2100]" : "bg-match-soft text-match-ink"
              }`}
            >
              {STRENGTH[match.strength]}
            </span>
          </span>
          <span className="mt-1.5 block truncate text-lg font-semibold">{item.title}</span>
          <span className="block truncate text-sm text-muted">
            {item.spot}, {formatDay(item.happenedOn).toLowerCase()}
          </span>
          <span className="mt-2 flex flex-wrap gap-1.5">
            {match.reasons.slice(0, 3).map((reason) => (
              <span key={reason} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink-2">
                {reason}
              </span>
            ))}
          </span>
        </span>
      </Link>
    </li>
  );
}
