"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, LoaderCircle, Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";

const KINDS = [
  { id: "", label: "All", count: "all" },
  { id: "lost", label: "Lost", count: "lost" },
  { id: "found", label: "Found", count: "found" },
] as const;

export function BoardFilters({ counts }: { counts: { all: number; lost: number; found: number } }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const kind = params.get("type") ?? "";
  const category = params.get("category") ?? "";
  const firstRender = useRef(true);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Search as you type, a beat after the last keystroke.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => update({ q: query.trim() }), 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the query should trigger this
  }, [query]);

  const kindIndex = Math.max(0, KINDS.findIndex((k) => k.id === kind));

  return (
    <div className="flex flex-col gap-2.5 md:flex-row">
      <label className="relative flex-1">
        <span className="sr-only">Search items</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items, places or areas"
          className="field h-12 pl-11 pr-11"
          enterKeyHint="search"
        />
        {pending ? (
          <LoaderCircle className="absolute right-4 top-1/2 size-[18px] -translate-y-1/2 animate-spin text-muted" aria-label="Loading" />
        ) : query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Clear search"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </label>

      <div className="flex gap-2.5">
        <div
          role="radiogroup"
          aria-label="Show"
          className="relative grid h-12 flex-1 grid-cols-3 rounded-xl border border-line bg-surface p-1 md:w-72 md:flex-none"
        >
          <span
            aria-hidden
            className={`absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg transition-all duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] ${
              kind === "lost" ? "bg-lost" : kind === "found" ? "bg-found" : "bg-ink"
            }`}
            style={{ transform: `translateX(${kindIndex * 100}%)` }}
          />
          {KINDS.map((k) => {
            const active = k.id === kind;
            return (
              <button
                key={k.id || "all"}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => update({ type: k.id })}
                className={`relative z-10 rounded-lg text-[0.8125rem] font-semibold transition-colors duration-300 sm:text-sm ${
                  active ? (k.id ? "text-white" : "text-bg") : "text-ink-2 hover:text-ink"
                }`}
              >
                {k.label}
                <span className={`ml-1 tabular-nums sm:ml-1.5 ${active ? "opacity-80" : "text-muted"}`}>{counts[k.count]}</span>
              </button>
            );
          })}
        </div>

        <label className="relative w-34 shrink-0 sm:w-40 md:w-48">
          <span className="sr-only">Category</span>
          <select
            value={category}
            onChange={(e) => update({ category: e.target.value })}
            className="field h-12 cursor-pointer appearance-none pr-9 text-sm font-medium"
          >
            <option value="">Any category</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </label>
      </div>
    </div>
  );
}
