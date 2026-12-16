/** Fuzzy name matching for Reel to Order. Pure functions, no AI. */

const ALIAS: Record<string, string> = {
  dumpling: "momo", chhole: "chole", chola: "chole", chana: "chole", chickpea: "chole", omelet: "omelette", briyani: "biryani", biriyani: "biryani",
  frankie: "roll", murgh: "chicken", murg: "chicken", gosht: "mutton", anda: "egg", kulcha: "kulche", bhatura: "bhature", chai: "tea", schezuan: "schezwan", szechuan: "schezwan", szechwan: "schezwan",
};
const STOP = new Set(["with", "and", "the", "of", "in", "at", "a", "an", "style", "special", "famous", "best", "pc", "homemade", "recipe", "street", "food"]);
/** Words many dishes share. They count half, so "Chicken Biryani" is closer to "Veg Biryani" than to "Chicken Thukpa". */
const COMMON_DISH = new Set(["veg", "chicken", "paneer", "mutton", "egg", "jain", "masala", "fried", "spicy", "cheese", "cheesy", "butter", "rice", "combo", "box", "bowl", "platter", "plain", "steamed", "tandoori", "regular", "mini", "classic", "loaded", "hot"]);
const COMMON_PLACE = new Set(["restaurant", "cafe", "kitchen", "house", "hotel", "bar", "point", "corner", "express", "shree", "shri", "roll", "biryani", "pizza", "momo", "thali", "dhaba", "tea", "coffee"]);

export function tokens(name: string): string[] {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.replace(/(?<=o)es$|s$/, "") : w))
    .map((w) => ALIAS[w] ?? w)
    .filter((w) => w && !STOP.has(w));
}

const bigrams = (s: string) => Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2));
/** Equal, or close enough to be a typo or an OCR slip. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5) return false;
  const [x, y] = [bigrams(a), bigrams(b)];
  const left = [...y];
  const shared = x.filter((g) => {
    const i = left.indexOf(g);
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  }).length;
  return (2 * shared) / (x.length + y.length) >= 0.7;
}

/** 0 to 1. Words in common, weighted; at least 0.75 when the menu name contains the whole wanted name. */
function similarity(wanted: string, name: string, common: Set<string>): number {
  const [a, b] = [tokens(wanted), tokens(name)];
  const weight = (w: string) => (common.has(w) ? 0.5 : 1);
  const sum = (ws: string[]) => ws.reduce((s, w) => s + weight(w), 0);
  if (!a.length || !b.length) return 0;
  const shared = a.filter((w) => b.some((v) => sameWord(w, v)));
  const overlap = Math.min(1, (2 * sum(shared)) / (sum(a) + sum(b)));
  return shared.length === a.length && sum(a) >= 1 ? Math.max(0.75, overlap) : overlap;
}

/** Words that make it another dish: a paneer tikka roll is close to paneer tikka, but not the same. */
const FORMS = new Set(["roll", "wrap", "biryani", "sandwich", "pizza", "salad", "burger", "toast", "momo", "bowl", "soup", "noodle", "dosa", "paratha", "thali"]);
const JUST_CLOSE = 0.65;

export function dishSimilarity(wanted: string, name: string): number {
  const s = similarity(wanted, name, COMMON_DISH);
  const [a, b] = [wanted, name].map((x) => tokens(x).filter((w) => FORMS.has(w)));
  return [...a, ...b].every((w) => a.includes(w) && b.includes(w)) ? s : Math.min(s, JUST_CLOSE);
}
export const placeSimilarity = (wanted: string, name: string) => similarity(wanted, name, COMMON_PLACE);

/** Search terms for a gateway that matches whole phrases: the full name, then its telling words. */
export function searchTerms(dish: string): string[] {
  const words = tokens(dish);
  const telling = words.filter((w) => !COMMON_DISH.has(w));
  const typed = dish.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w) && !COMMON_DISH.has(w));
  return [...new Set([dish.trim().toLowerCase(), ...telling, ...typed, ...(telling.length ? [] : words)])].slice(0, 5);
}

/** Keeps the first spelling of each name. */
export const distinct = (names: (string | null)[]): string[] => {
  const seen = new Set<string>();
  return names.filter((n): n is string => n !== null && !seen.has(n.toLowerCase()) && Boolean(seen.add(n.toLowerCase())));
};
