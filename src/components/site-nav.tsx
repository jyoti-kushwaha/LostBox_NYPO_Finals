"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Inbox, LayoutGrid, LogOut, Plus } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { initialOf } from "@/lib/names";
import { ThemeToggle } from "./theme-toggle";

function useUnreadCount(enabled: boolean): number {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/unread", { cache: "no-store" });
        if (!res.ok) throw new Error(`Unread count request failed: ${res.status}`);
        const data: unknown = await res.json();
        const value =
          typeof data === "object" && data !== null && "count" in data && typeof data.count === "number"
            ? data.count
            : 0;
        if (!cancelled) setCount(value);
      } catch (error) {
        // The badge is decorative; keep the last known count and report the failure.
        console.warn(error);
      }
    };
    void load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pathname, enabled]);
  return enabled ? count : 0;
}

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Lostbox home">
      <svg
        viewBox="0 0 28 34"
        className="h-8 w-7 transition-transform duration-500 group-hover:-rotate-6"
        aria-hidden
      >
        <path d="M7 1h14l6 6v24a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7z" fill="var(--ink)" />
        <circle cx="14" cy="8" r="3.2" fill="var(--bg)" />
        <rect x="6" y="16" width="16" height="3" rx="1.5" fill="var(--lost)" />
        <rect x="6" y="22" width="10" height="3" rx="1.5" fill="var(--found)" />
      </svg>
      <span className="font-wide text-[1.35rem] font-extrabold tracking-tight">Lostbox</span>
    </Link>
  );
}

function AccountMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const signOut = async () => {
    setError(null);
    const result = await authClient.signOut();
    if (result.error) {
      setError("Couldn't log out. Try again.");
      return;
    }
    setOpen(false);
    router.push("/");
    router.refresh();
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${name}`}
        className="grid size-10 place-items-center rounded-full bg-ink text-[0.95rem] font-bold text-bg transition-transform active:scale-95"
      >
        {initialOf(name)}
      </button>
      {open ? (
        <div
          role="menu"
          className="animate-pop absolute right-0 top-12 w-64 rounded-2xl border border-line bg-surface p-2 shadow-[0_18px_40px_-20px_hsl(var(--shadow-color)/0.45)]"
        >
          <div className="px-3 py-2.5">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-muted">{email}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link
            role="menuitem"
            href="/inbox"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface-2"
          >
            <Inbox className="size-4" aria-hidden />
            Inbox and your posts
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-surface-2"
          >
            <LogOut className="size-4" aria-hidden />
            Log out
          </button>
          {error ? <p role="alert" className="px-3 pb-2 text-sm text-lost-ink">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user.emailVerified ? session.user : null;
  const unread = useUnreadCount(Boolean(user));
  const links = [
    { href: "/", label: "Board", active: pathname === "/" },
    { href: "/inbox", label: "Inbox", active: pathname.startsWith("/inbox"), badge: unread },
  ];
  const authPage = pathname === "/login" || pathname === "/signup";

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2 md:gap-3" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              className={`relative hidden rounded-lg px-3 py-2 text-[0.95rem] font-medium transition-colors md:inline-flex ${
                link.active ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {link.label}
              {link.badge ? (
                <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-lost px-1.5 text-xs font-bold text-white">
                  {link.badge}
                </span>
              ) : null}
            </Link>
          ))}
          <ThemeToggle />
          {isPending ? (
            <span className="size-10 animate-pulse rounded-full bg-surface-2" aria-hidden />
          ) : user ? (
            <>
              <Link href="/post" className="btn btn-ink hidden md:inline-flex">
                <Plus className="size-4" strokeWidth={2.5} aria-hidden />
                Post an item
              </Link>
              <AccountMenu name={user.name} email={user.email} />
            </>
          ) : authPage ? null : (
            <>
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn px-3 text-ink-2 hover:text-ink">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-ink hidden sm:inline-flex">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const unread = useUnreadCount(Boolean(session?.user.emailVerified));
  const item = (active: boolean) =>
    `flex flex-1 flex-col items-center gap-1 py-2 text-xs font-medium transition-colors ${
      active ? "text-ink" : "text-muted"
    }`;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex max-w-md items-end px-6">
        <Link href="/" className={item(pathname === "/")} aria-current={pathname === "/" ? "page" : undefined}>
          <LayoutGrid className="size-5" aria-hidden />
          Board
        </Link>
        <Link href="/post" className="-mt-5 flex flex-1 flex-col items-center gap-1 pb-2 text-xs font-semibold">
          <span className="grid size-13 place-items-center rounded-2xl bg-ink text-bg shadow-lg transition-transform active:scale-95">
            <Plus className="size-6" strokeWidth={2.5} aria-hidden />
          </span>
          Post
        </Link>
        <Link
          href="/inbox"
          className={item(pathname.startsWith("/inbox"))}
          aria-current={pathname.startsWith("/inbox") ? "page" : undefined}
        >
          <span className="relative">
            <Inbox className="size-5" aria-hidden />
            {unread > 0 ? (
              <span className="absolute -right-2.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-lost px-1 text-[10px] font-bold text-white">
                {unread}
              </span>
            ) : null}
          </span>
          Inbox
        </Link>
      </div>
    </nav>
  );
}
