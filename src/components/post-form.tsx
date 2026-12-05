"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { Camera, ImagePlus, LoaderCircle, Lock, MapPin, Sparkles, Trash2 } from "lucide-react";
import { postItemAction, type PostItemState } from "@/app/actions";
import { CATEGORIES, type ItemKind } from "@/lib/categories";
import { formatDay } from "@/lib/format";
import { CategoryIcon } from "./category-icon";
import { ItemArt, KindBadge } from "./item-tag";
import { PinPicker, type Pin } from "./location-map";

const SPOTS = [
  "Library", "Canteen", "Main gate", "Playground", "Bus stop", "School bus",
  "Auditorium", "Computer lab", "Science lab", "Basketball court", "Park",
  "Clubhouse", "Parking", "Swimming pool",
];

interface Suggestion {
  id: string;
  num: number;
  kind: ItemKind;
  title: string;
  category: string;
  spot: string;
  happenedOn: string;
  photo: string | null;
  strength: "strong" | "likely" | "possible";
  reasons: string[];
}

function isSuggestionList(value: unknown): value is { matches: Suggestion[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "matches" in value &&
    Array.isArray(value.matches)
  );
}

function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Shrinks big phone photos and re-encodes them, which also strips EXIF data such as GPS location. */
async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not process the photo"))),
      "image/jpeg",
      0.85,
    ),
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function PostForm({
  initialKind,
  viewerName,
  defaultAddress,
  knownAddresses,
}: {
  initialKind: ItemKind;
  viewerName: string;
  defaultAddress: string;
  knownAddresses: string[];
}) {
  const [state, formAction, pending] = useActionState<PostItemState, FormData>(postItemAction, null);
  const [kind, setKind] = useState<ItemKind>(initialKind);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [address, setAddress] = useState(defaultAddress);
  const [spot, setSpot] = useState("");
  const [pin, setPin] = useState<Pin | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [happenedOn, setHappenedOn] = useState(localToday);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const spotsId = useId();
  const addressesId = useId();

  const errors: Record<string, string | undefined> = { ...state?.errors, ...localErrors };

  // Live match suggestions while the post is being written.
  useEffect(() => {
    if (title.trim().length < 3) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const qs = new URLSearchParams({ kind, title, category, address, spot, happenedOn, description });
      if (pin) {
        qs.set("lat", String(pin.lat));
        qs.set("lng", String(pin.lng));
      }
      try {
        const res = await fetch(`/api/suggest?${qs.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`Suggestions request failed: ${res.status}`);
        const data: unknown = await res.json();
        setSuggestions(isSuggestionList(data) ? data.matches : []);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.warn(error);
      }
    }, 350);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [kind, title, category, address, spot, pin, happenedOn, description]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const shownSuggestions = title.trim().length >= 3 ? suggestions : [];

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLocalErrors((e) => ({ ...e, photo: "That file isn't an image." }));
      return;
    }
    setPhotoBusy(true);
    try {
      const blob = await preparePhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      setLocalErrors((e) => {
        const next = { ...e };
        delete next.photo;
        return next;
      });
    } catch (error) {
      setLocalErrors((e) => ({
        ...e,
        photo: error instanceof Error ? error.message : "Could not read that photo. Try another one.",
      }));
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const missing: Record<string, string> = {};
    if (title.trim().length < 3) missing.title = "Name the item, like “Blue steel water bottle”.";
    if (!category) missing.category = "Pick a category.";
    if (address.trim().length < 5) missing.address = "Add the address, like “Greenwood School, Sector 21, Delhi”.";
    if (spot.trim().length < 2) missing.spot = "Say exactly where, like “Library, 2nd floor”.";
    setLocalErrors(missing);
    if (Object.keys(missing).length > 0) {
      document.getElementById(Object.keys(missing)[0] ?? "")?.focus();
      return;
    }

    const data = new FormData();
    data.set("kind", kind);
    data.set("title", title);
    data.set("category", category);
    data.set("address", address);
    data.set("spot", spot);
    if (pin) {
      data.set("lat", String(pin.lat));
      data.set("lng", String(pin.lng));
    }
    data.set("happenedOn", happenedOn);
    data.set("description", description);
    if (photo) data.set("photo", new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
    startTransition(() => formAction(data));
  };

  const fieldError = (name: string) =>
    errors[name] ? (
      <p id={`${name}-error`} className="animate-pop mt-1.5 text-sm font-medium text-lost-ink">
        {errors[name]}
      </p>
    ) : null;

  const other = kind === "lost" ? "found" : "lost";

  const suggestionPanel = (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <Sparkles className="size-[18px] text-match-ink" aria-hidden />
        {kind === "lost" ? "Already handed in?" : "Someone looking for it?"}
      </h2>
      {shownSuggestions.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          Start typing what it is. Any {other} posts that look like yours show up here.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-2">
            {shownSuggestions.length === 1 ? "This" : "These"} {other}{" "}
            {shownSuggestions.length === 1 ? "post looks" : "posts look"} similar. Check before posting.
          </p>
          <ul className="mt-4 space-y-3">
            {shownSuggestions.map((s) => (
              <li key={s.id} className="animate-pop">
                <Link
                  href={`/items/${s.id}`}
                  target="_blank"
                  className="flex gap-3 rounded-xl border border-line p-2.5 transition-colors hover:border-line-strong hover:bg-surface-2"
                >
                  <span className="size-16 shrink-0 overflow-hidden rounded-lg">
                    <ItemArt item={s} iconClassName="size-7" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <KindBadge kind={s.kind} className="text-[0.7rem]" />
                      <span className="rounded-md bg-match-soft px-1.5 py-0.5 text-[0.7rem] font-bold text-match-ink">
                        {s.strength === "strong" ? "Strong match" : s.strength === "likely" ? "Likely match" : "Possible match"}
                      </span>
                    </span>
                    <span className="mt-1 block truncate font-semibold">{s.title}</span>
                    <span className="block truncate text-xs text-muted">
                      {s.spot}, {formatDay(s.happenedOn).toLowerCase()}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className={`mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14 ${kind === "lost" ? "accent-lost" : "accent-found"}`}
    >
      <div className="space-y-12">
        <Section title="What is it?">
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Lost or found">
            {(["lost", "found"] as const).map((k) => {
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setKind(k)}
                  className={`rounded-xl border-2 px-4 py-3.5 text-left font-semibold transition-all duration-300 ${
                    active
                      ? k === "lost"
                        ? "border-lost bg-lost-soft"
                        : "border-found bg-found-soft"
                      : "border-line bg-surface text-ink-2 hover:border-line-strong"
                  }`}
                >
                  {k === "lost" ? "I lost something" : "I found something"}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="title" className="mb-2 block text-sm font-semibold">
              Item name
            </label>
            <input
              id="title"
              className="field text-base"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              placeholder="Blue steel water bottle"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-error" : undefined}
              autoComplete="off"
            />
            {fieldError("title")}
            {shownSuggestions.length > 0 ? (
              <div className="mt-4 lg:hidden" aria-live="polite">
                {suggestionPanel}
              </div>
            ) : null}
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Category</legend>
            <div
              id="category"
              tabIndex={-1}
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-describedby={errors.category ? "category-error" : undefined}
            >
              {CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(c.id)}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200 ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-ink"
                        : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    <CategoryIcon category={c.id} className={`size-4 shrink-0 ${active ? "text-[var(--accent-ink)]" : ""}`} />
                    {c.label}
                  </button>
                );
              })}
            </div>
            {fieldError("category")}
          </fieldset>
        </Section>

        <Section
          title={kind === "lost" ? "Where and when did you lose it?" : "Where and when did you find it?"}
          hint="The address and exact spot are required so the owner or finder knows where to look."
        >
          <div>
            <label htmlFor="address" className="mb-2 block text-sm font-semibold">
              Address
            </label>
            <input
              id="address"
              className="field text-base"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={120}
              list={addressesId}
              placeholder="School or colony, area, city"
              autoComplete="off"
              aria-invalid={Boolean(errors.address)}
              aria-describedby={errors.address ? "address-error" : undefined}
            />
            <datalist id={addressesId}>
              {knownAddresses.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
            {fieldError("address")}
          </div>

          <div className="grid gap-5 sm:grid-cols-[1fr_11rem]">
            <div>
              <label htmlFor="spot" className="mb-2 block text-sm font-semibold">
                Exact spot
              </label>
              <input
                id="spot"
                className="field text-base"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                maxLength={80}
                list={spotsId}
                placeholder="Library, 2nd floor"
                autoComplete="off"
                aria-invalid={Boolean(errors.spot)}
                aria-describedby={errors.spot ? "spot-error" : undefined}
              />
              <datalist id={spotsId}>
                {SPOTS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              {fieldError("spot")}
            </div>
            <div>
              <label htmlFor="happenedOn" className="mb-2 block text-sm font-semibold">
                Date
              </label>
              <input
                id="happenedOn"
                type="date"
                className="field text-base"
                value={happenedOn}
                max={localToday()}
                onChange={(e) => setHappenedOn(e.target.value)}
                aria-invalid={Boolean(errors.happenedOn)}
              />
              {fieldError("happenedOn")}
            </div>
          </div>

          {mapOpen ? (
            <PinPicker value={pin} onChange={setPin} />
          ) : (
            <button type="button" onClick={() => setMapOpen(true)} className="btn btn-quiet min-h-11 text-sm">
              <MapPin className="size-4" aria-hidden />
              Add a map pin <span className="font-normal text-muted">(optional)</span>
            </button>
          )}
          {fieldError("pin")}
        </Section>

        <Section title="Details" hint="Optional, but a photo and a few specifics make matches much easier.">
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <label htmlFor="description" className="text-sm font-semibold">
                Description
              </label>
              <span className={`text-xs tabular-nums ${description.length > 450 ? "text-lost-ink" : "text-muted"}`}>
                {description.length}/500
              </span>
            </div>
            <textarea
              id="description"
              className="field min-h-28 resize-y text-base leading-relaxed"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder={
                kind === "lost"
                  ? "Colour, brand, stickers, scratches, anything that makes it yours."
                  : "What it looks like and where it is now, like “handed to the school office”."
              }
              aria-invalid={Boolean(errors.description)}
            />
            {fieldError("description")}
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold">Photo</span>
            {photo ? (
              <div className="animate-pop relative overflow-hidden rounded-2xl border border-line bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview from a blob URL */}
                <img src={photo.url} alt="Selected photo" className="max-h-80 w-full object-contain" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="btn btn-quiet absolute right-3 top-3 min-h-9 px-3 text-sm"
                >
                  <Trash2 className="size-4" aria-hidden />
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void pickPhoto(e.dataTransfer.files[0]);
                }}
                className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors duration-200 ${
                  dragging ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-line-strong bg-surface hover:border-[var(--accent)]"
                }`}
              >
                {photoBusy ? (
                  <LoaderCircle className="size-6 animate-spin text-muted" aria-hidden />
                ) : (
                  <span className="text-muted">
                    <Camera className="size-6 md:hidden" aria-hidden />
                    <ImagePlus className="hidden size-6 md:block" aria-hidden />
                  </span>
                )}
                <span className="font-medium">
                  <span className="md:hidden">Take or choose a photo</span>
                  <span className="hidden md:inline">Drop a photo here or click to choose</span>
                </span>
                <span className="text-sm text-muted">We resize it and remove location data.</span>
              </button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {fieldError("photo")}
          </div>
        </Section>

        <div className="space-y-4 border-t border-line pt-8">
          {errors.form ? (
            <p className="rounded-xl bg-lost-soft px-4 py-3 font-medium text-lost-ink">{errors.form}</p>
          ) : null}
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Lock className="size-3.5 shrink-0" aria-hidden />
              Posting as {viewerName}. Your email stays private.
            </p>
            <button type="submit" className="btn btn-accent h-12 w-full text-base sm:w-auto sm:px-8" disabled={pending || photoBusy}>
              {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
              {pending ? "Posting…" : kind === "lost" ? "Post lost item" : "Post found item"}
            </button>
          </div>
        </div>
      </div>

      <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start" aria-live="polite">
        {suggestionPanel}
        <p className="mt-4 flex gap-2 px-1 text-sm leading-relaxed text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Your post is public, but your email isn&apos;t. People reply through private messages.
        </p>
      </aside>
    </form>
  );
}
