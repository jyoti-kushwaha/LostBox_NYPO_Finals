export const CATEGORIES = [
  { id: "bottles", label: "Bottles & tiffins" },
  { id: "id-cards", label: "ID & cards" },
  { id: "electronics", label: "Electronics" },
  { id: "keys", label: "Keys" },
  { id: "stationery", label: "Books & stationery" },
  { id: "clothing", label: "Clothing" },
  { id: "bags", label: "Bags" },
  { id: "accessories", label: "Glasses & watches" },
  { id: "sports", label: "Sports gear" },
  { id: "other", label: "Other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

const CATEGORY_IDS: ReadonlySet<string> = new Set(CATEGORIES.map((c) => c.id));

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === "string" && CATEGORY_IDS.has(value);
}

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
}

export type ItemKind = "lost" | "found";

export function isItemKind(value: unknown): value is ItemKind {
  return value === "lost" || value === "found";
}
