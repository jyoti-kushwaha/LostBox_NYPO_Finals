import { isCategoryId, isItemKind, type CategoryId, type ItemKind } from "./categories";

const EMAIL = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9.-]+\s*(\.|\(dot\))\s*[a-z]{2,}/i;
// 8+ digits, allowing spaces, dashes, dots, brackets and a leading +.
const PHONE = /(\+?\d[\s\-.()]*){8,}/;

/** True when text looks like it contains a phone number or email address. */
export function containsContactDetails(text: string): boolean {
  return EMAIL.test(text) || PHONE.test(text);
}

/** Collapses whitespace and strips control characters. */
export function cleanText(value: unknown, { multiline = false } = {}): string {
  if (typeof value !== "string") return "";
  const noControl = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  if (multiline) {
    return noControl
      .replace(/\r\n?/g, "\n")
      .replace(/[^\S\n]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return noControl.replace(/\s+/g, " ").trim();
}

export interface ItemDraft {
  kind: ItemKind;
  title: string;
  category: CategoryId;
  address: string;
  spot: string;
  lat: number | null;
  lng: number | null;
  happenedOn: string;
  description: string;
}

export type FieldErrors = Partial<Record<keyof ItemDraft | "pin" | "photo" | "form", string>>;

export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const NO_CONTACT =
  "Leave phone numbers and emails out. People can reach you through private messages.";

function isoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** The name shown on posts and in messages. */
export function validateDisplayName(raw: unknown): string | { error: string } {
  const name = cleanText(raw);
  if (name.length < 2) return { error: "Add a name so people know who they're talking to." };
  if (name.length > 40) return { error: "Keep your name under 40 characters." };
  if (containsContactDetails(name)) return { error: NO_CONTACT };
  return name;
}

const ITEM_FORM_FIELDS = [
  "kind", "title", "category", "address", "spot", "lat", "lng", "happenedOn", "description",
] as const;

/** Pulls the post form's fields out of submitted form data, ready for validateItemDraft. */
export function itemInputFrom(form: FormData): Record<string, unknown> {
  return Object.fromEntries(ITEM_FORM_FIELDS.map((field) => [field, form.get(field)]));
}

/** Reads an optional map pin; both coordinates or neither. */
export function parsePin(
  rawLat: unknown,
  rawLng: unknown,
): { lat: number; lng: number } | null | { error: string } {
  const latText = typeof rawLat === "string" ? rawLat.trim() : "";
  const lngText = typeof rawLng === "string" ? rawLng.trim() : "";
  if (!latText && !lngText) return null;
  const lat = Number(latText);
  const lng = Number(lngText);
  if (!latText || !lngText || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return { error: "That map pin isn't valid. Remove it and drop it again." };
  }
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

export function validateItemDraft(
  input: Record<string, unknown>,
  today: string,
): Validated<ItemDraft> {
  const errors: FieldErrors = {};
  const kind = input.kind;
  const title = cleanText(input.title);
  const category = input.category;
  const address = cleanText(input.address);
  const spot = cleanText(input.spot);
  const pin = parsePin(input.lat, input.lng);
  const happenedOn = cleanText(input.happenedOn);
  const description = cleanText(input.description, { multiline: true });

  if (!isItemKind(kind)) errors.kind = "Choose whether you lost or found it.";
  if (title.length < 3) errors.title = "Name the item, like “Blue steel water bottle”.";
  else if (title.length > 80) errors.title = "Keep the name under 80 characters.";
  if (!isCategoryId(category)) errors.category = "Pick a category.";
  if (address.length < 5) errors.address = "Add the address, like “Greenwood School, Sector 21, Delhi”.";
  else if (address.length > 120) errors.address = "Keep the address under 120 characters.";
  if (spot.length < 2) errors.spot = "Say exactly where, like “Library, 2nd floor”.";
  else if (spot.length > 80) errors.spot = "Keep the spot under 80 characters.";
  if (pin && "error" in pin) errors.pin = pin.error;
  if (!isoDate(happenedOn)) errors.happenedOn = "Pick a date.";
  else if (happenedOn > today) errors.happenedOn = "The date can't be in the future.";
  if (description.length > 500) errors.description = "Keep the description under 500 characters.";

  for (const [field, value] of [
    ["title", title],
    ["address", address],
    ["spot", spot],
    ["description", description],
  ] as const) {
    if (!errors[field] && containsContactDetails(value)) errors[field] = NO_CONTACT;
  }

  if (Object.keys(errors).length > 0 || !isItemKind(kind) || !isCategoryId(category) || (pin && "error" in pin)) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      kind,
      title,
      category,
      address,
      spot,
      lat: pin ? pin.lat : null,
      lng: pin ? pin.lng : null,
      happenedOn,
      description,
    },
  };
}

export function validateMessage(raw: unknown): string | { error: string } {
  const body = cleanText(raw, { multiline: true });
  if (body.length < 1) return { error: "Write a message first." };
  if (body.length > 1000) return { error: "Keep messages under 1000 characters." };
  return body;
}
