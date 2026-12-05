/** Words that carry no meaning for matching or search. */
const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "in", "on", "at", "to", "for", "with",
  "my", "its", "it", "is", "was", "near", "by", "from", "some", "one", "has",
  "have", "had", "this", "that", "there", "here", "lost", "found", "left",
  "someone", "please", "very", "small", "big", "large", "new", "old", "item",
  "i", "me", "we", "our", "his", "her", "their", "be", "been", "inside", "outside",
]);

/** Different words people use for the same thing, mapped to one canonical word. */
const SYNONYMS: Record<string, string> = {
  flask: "bottle", tumbler: "bottle", sipper: "bottle", thermos: "bottle",
  botle: "bottle", bottel: "bottle", tiffin: "lunchbox", lunch: "lunchbox",
  specs: "glasses", spectacles: "glasses", eyeglasses: "glasses", spects: "glasses",
  earbuds: "earphones", earbud: "earphones", earpods: "earphones",
  airpods: "earphones", headphones: "earphones", headset: "earphones",
  earphone: "earphones",
  mobile: "phone", cellphone: "phone", smartphone: "phone", iphone: "phone",
  keychain: "key", keyring: "key",
  hoodie: "jacket", sweatshirt: "jacket", sweater: "jacket", jumper: "jacket",
  cardigan: "jacket", blazer: "jacket", coat: "jacket", windcheater: "jacket",
  backpack: "bag", schoolbag: "bag", rucksack: "bag", satchel: "bag",
  pouch: "case", pencilbox: "case", geometry: "case",
  identity: "id", icard: "id", idcard: "id",
  calc: "calculator", casio: "calculator",
  lib: "library", cafeteria: "canteen", cafe: "canteen", mess: "canteen",
  playground: "ground", field: "ground", court: "ground",
  grey: "gray", navy: "blue", violet: "purple", golden: "gold", crimson: "red",
  steel: "metal", metallic: "metal", aluminium: "metal", aluminum: "metal",
};

export const COLORS = new Set([
  "red", "blue", "green", "yellow", "black", "white", "gray", "pink", "purple",
  "orange", "brown", "silver", "gold", "maroon", "beige", "transparent", "teal",
]);

function singular(word: string): string {
  if (word.length > 3 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

/** Lowercase, split, singularise and canonicalise a piece of free text. */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().normalize("NFKD").split(/[^a-z0-9]+/)) {
    if (raw.length < 2 || STOP_WORDS.has(raw)) continue;
    const direct = SYNONYMS[raw];
    const word = direct ?? SYNONYMS[singular(raw)] ?? singular(raw);
    if (!STOP_WORDS.has(word)) out.push(word);
  }
  return out;
}

export function colorsIn(tokens: readonly string[]): Set<string> {
  return new Set(tokens.filter((t) => COLORS.has(t)));
}
