import { categoryLabel, type ItemKind } from "./categories";
import { COLORS, colorsIn, tokenize } from "./text";

export interface Matchable {
  id: string;
  kind: ItemKind;
  title: string;
  category: string;
  /** School or colony, area and city. */
  address: string;
  /** Where exactly, like "Library, 2nd floor". */
  spot: string;
  /** Optional map pin. */
  lat?: number | null;
  lng?: number | null;
  /** Calendar date, YYYY-MM-DD. */
  happenedOn: string;
  description: string;
}

export interface MatchResult<T extends Matchable> {
  item: T;
  /** 0–1. */
  score: number;
  strength: "strong" | "likely" | "possible";
  reasons: string[];
}

const DAY_MS = 86_400_000;
export const MATCH_THRESHOLD = 0.4;

function weightedTokens(item: Matchable): Map<string, number> {
  const weights = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const token of tokenize(text)) {
      if (COLORS.has(token)) continue; // colours are scored separately
      weights.set(token, Math.max(weights.get(token) ?? 0, weight));
    }
  };
  add(item.description, 1);
  add(item.title, 2);
  return weights;
}

/** Weighted Dice coefficient: shared weight over average total weight. */
function weightedDice(a: Map<string, number>, b: Map<string, number>) {
  let shared = 0;
  let total = 0;
  for (const [key, wa] of a) {
    shared += Math.min(wa, b.get(key) ?? 0);
    total += wa;
  }
  for (const wb of b.values()) total += wb;
  return total === 0 ? 0 : (2 * shared) / total;
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const x of a) if (b.has(x)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** Pins further apart than this are treated as different places entirely. */
const MAX_PIN_DISTANCE_M = 20_000;

/** Great-circle distance in metres between two map pins. */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function pinOf(item: Matchable): { lat: number; lng: number } | null {
  return typeof item.lat === "number" && typeof item.lng === "number" ? { lat: item.lat, lng: item.lng } : null;
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS);
}

/**
 * Scores how likely a lost item and a found item are the same object.
 * Returns null for pairs that cannot match (same kind, or found long before it was lost).
 */
export function scorePair<T extends Matchable>(
  source: Matchable,
  candidate: T,
): MatchResult<T> | null {
  if (source.kind === candidate.kind || source.id === candidate.id) return null;
  const lost = source.kind === "lost" ? source : candidate;
  const found = source.kind === "found" ? source : candidate;

  const gap = daysBetween(lost.happenedOn, found.happenedOn);
  if (Number.isNaN(gap) || gap < -2) return null;

  const sourcePin = pinOf(source);
  const candidatePin = pinOf(candidate);
  const metres = sourcePin && candidatePin ? distanceMeters(sourcePin, candidatePin) : null;
  if (metres !== null && metres > MAX_PIN_DISTANCE_M) return null;

  const reasons: string[] = [];

  const sourceWords = weightedTokens(source);
  const candidateWords = weightedTokens(candidate);
  const text = weightedDice(sourceWords, candidateWords);
  const shared = [...sourceWords.keys()].filter((w) => candidateWords.has(w));
  if (shared.length > 0) {
    reasons.push(`Both mention ${shared.slice(0, 3).join(", ")}`);
  }

  const sameCategory = source.category === candidate.category;
  if (sameCategory) reasons.push(`Both in ${categoryLabel(source.category)}`);

  const sourceColors = colorsIn(tokenize(`${source.title} ${source.description}`));
  const candidateColors = colorsIn(
    tokenize(`${candidate.title} ${candidate.description}`),
  );
  let color = 0;
  if (sourceColors.size > 0 && candidateColors.size > 0) {
    const common = [...sourceColors].filter((c) => candidateColors.has(c));
    color = common.length > 0 ? 1 : -1;
    if (common.length > 0) reasons.push(`Both ${common.slice(0, 2).join(" and ")}`);
  }

  const spot = jaccard(new Set(tokenize(source.spot)), new Set(tokenize(candidate.spot)));
  const area = jaccard(new Set(tokenize(source.address)), new Set(tokenize(candidate.address)));
  const nearby = metres === null ? 0 : metres <= 150 ? 1 : metres <= 600 ? 0.6 : metres <= 2_000 ? 0.3 : 0;
  const place = Math.max(spot, area * 0.6, nearby);
  if (metres !== null && metres <= 600) reasons.push(`Pinned ${Math.max(5, Math.round(metres / 5) * 5)} m apart`);
  else if (spot > 0) reasons.push(`Around ${candidate.spot}`);
  else if (area > 0) reasons.push(`Same area: ${candidate.address.split(",")[0]}`);

  const date = gap <= 0 ? 1 : Math.max(0, 1 - gap / 30);
  if (gap <= 0) reasons.push("Same day");
  else if (gap <= 7) reasons.push(`Found ${gap} day${gap === 1 ? "" : "s"} after it went missing`);

  const raw =
    0.45 * text + 0.2 * (sameCategory ? 1 : 0) + 0.15 * color + 0.1 * place + 0.1 * date;
  const score = Math.max(0, Math.min(1, raw));
  // Shared category and colour alone is not enough: the descriptions must overlap too,
  // and across categories they must overlap a lot (one shared word like "case" isn't enough).
  if (score < MATCH_THRESHOLD || text === 0 || (!sameCategory && text < 0.4)) return null;

  const strength = score >= 0.7 ? "strong" : score >= 0.55 ? "likely" : "possible";
  return { item: candidate, score, strength, reasons };
}

export function findMatches<T extends Matchable>(
  source: Matchable,
  candidates: readonly T[],
  limit = 4,
): MatchResult<T>[] {
  const results: MatchResult<T>[] = [];
  for (const candidate of candidates) {
    const result = scorePair(source, candidate);
    if (result) results.push(result);
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** True when every word of the query appears (as a word or word prefix) in the item. */
export function matchesQuery(item: Matchable, query: string): boolean {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return true;
  const haystack = tokenize(
    `${item.title} ${item.description} ${item.spot} ${item.address} ${categoryLabel(item.category)}`,
  );
  return queryTokens.every((q) => haystack.some((h) => h === q || h.startsWith(q)));
}
