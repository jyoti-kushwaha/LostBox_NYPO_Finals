import Link from "next/link";
import { Suspense } from "react";
import { PackageSearch } from "lucide-react";
import { BoardFilters } from "@/components/board-filters";
import { ItemTag } from "@/components/item-tag";
import { isCategoryId, isItemKind } from "@/lib/categories";
import { boardStats, listItems, matchesFor } from "@/lib/store";

export default async function BoardPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const pick = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };
  const type = pick("type");
  const category = pick("category");
  const query = pick("q").slice(0, 100);
  const showReturned = pick("status") === "returned";
  const kind = isItemKind(type) ? type : undefined;

  // Counts on the Lost / Found switch follow the current search and category.
  const matching = listItems({
    status: showReturned ? "returned" : "active",
    category: isCategoryId(category) ? category : undefined,
    query,
  });
  const counts = {
    all: matching.length,
    lost: matching.filter((item) => item.kind === "lost").length,
    found: matching.filter((item) => item.kind === "found").length,
  };
  const items = kind ? matching.filter((item) => item.kind === kind) : matching;
  const visible = items.slice(0, 60);
  const matchCounts = new Map(
    showReturned ? [] : visible.map((item) => [item.id, matchesFor(item).length]),
  );
  const { returnedThisWeek } = boardStats();
  const filtered = Boolean(type || category || query);

  return (
    <>
      <section className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-6 pt-8 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pt-10 lg:pb-8 lg:pt-12">
        <div className="animate-rise">
          <h1 className="font-wide text-3xl font-extrabold tracking-tight sm:text-4xl">Lost &amp; found</h1>
          <p className="mt-2 max-w-2xl text-ink-2">
            Post what went missing or what you picked up. Owners and finders talk privately.
          </p>
        </div>
        <div className="animate-rise flex gap-2.5" style={{ animationDelay: "80ms" }}>
          <Link href="/post?type=lost" className="btn btn-accent accent-lost flex-1 sm:flex-none">
            I lost something
          </Link>
          <Link href="/post?type=found" className="btn btn-accent accent-found flex-1 sm:flex-none">
            I found something
          </Link>
        </div>
      </section>

      {/* Full-width so its divider lines up with the header's, not just the content column. */}
      <section aria-label="Search and filters" className="sticky top-16 z-30 border-b border-line/70 bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <Suspense fallback={<div className="h-12" />}>
            <BoardFilters counts={counts} />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="results" className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pt-10">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 id="results" className="font-semibold text-ink-2">
            {showReturned
              ? "Back with their owners"
              : filtered
                ? `${items.length} ${items.length === 1 ? "result" : "results"}`
                : "Newest first"}
          </h2>
          {showReturned ? (
            <Link href="/" className="text-sm font-medium text-ink-2 hover:text-ink hover:underline">
              Back to the board
            </Link>
          ) : (
            <Link href="/?status=returned" className="text-sm font-medium text-ink-2 hover:text-ink hover:underline">
              {returnedThisWeek > 0 ? `${returnedThisWeek} returned this week` : "Returned items"}
            </Link>
          )}
        </div>

        {visible.length > 0 ? (
          <ul className="grid grid-cols-1 gap-x-6 gap-y-8 min-[520px]:grid-cols-2 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-10 xl:grid-cols-4">
            {visible.map((item, index) => (
              <ItemTag key={item.id} item={item} index={index} matchCount={matchCounts.get(item.id) ?? 0} />
            ))}
          </ul>
        ) : (
          <div className="animate-pop mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
            <PackageSearch className="size-10 text-muted" aria-hidden />
            <h3 className="mt-4 text-lg font-semibold">
              {query ? `Nothing matches “${query}” yet` : "Nothing here yet"}
            </h3>
            <p className="mt-2 text-ink-2">
              Try fewer words or another category. If it&apos;s still missing, post it so the
              person who finds it can reach you.
            </p>
            <Link href="/post" className="btn btn-ink mt-6">
              Post an item
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
