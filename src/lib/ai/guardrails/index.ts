/**
 * Concierge guardrails: pure functions, no AI. The plan pipeline uses them to filter dishes before the
 * model sees them, and runs the assert* checks again on the final cart. Each assert* returns the
 * violations it found; an empty list means it passed.
 */
import type { Diet } from "@/contracts/common";
import type { Cart, MenuItem } from "@/contracts/swiggy";
import { formatINR } from "@/lib/client/format";

const MEAT = /\b(chicken|mutton|fish|prawns?|shrimp|keema|lamb|beef|pork|bacon|ham|crab|murgh?|gosht)\b/i;
const EGG = /\b(eggs?|anda|omelettes?|omelets?)\b/i;
const NOT_JAIN = /\b(onions?|pyaa?z|garlic|lehsun|lasooni|potato(es)?|aloo|batata|carrots?|gajar|beetroots?|radish|mooli|ginger|adrak)\b/i;

const DAIRY = /\b(milk|paneer|cheese|curd|yogh?urt|dahi|butter|ghee|cream|whey)\b/i;

/** "No onion, no garlic" and "raw banana instead of potato" describe what is absent, so they are not a conflict. */
const present = (text: string) => text.replace(/\b(no|without|instead of|free of)\b[^.;]*/gi, " ");
const textOf = (i: MenuItem) => `${i.name}. ${present(i.description ?? "")}`;

/** Does this dish suit someone on this diet? Tags are required, and a dish whose text contradicts its tag is refused. */
export function suitsDiet(item: MenuItem, diet: Diet): boolean {
  const text = textOf(item);
  const veg = item.isVeg && !item.dietTags.some((t) => t === "nonveg" || t === "egg") && !MEAT.test(text) && !EGG.test(text);
  switch (diet) {
    case "nonveg":
      return true;
    case "egg":
      return veg || (item.dietTags.includes("egg") && !item.dietTags.includes("nonveg") && !MEAT.test(text));
    case "jain":
      return veg && item.dietTags.includes("jain") && !NOT_JAIN.test(text);
    case "vegan":
      return veg && item.dietTags.includes("vegan");
    case "veg":
    case "other": // Unknown diet: veg is the safest guess.
      return veg;
  }
}

/** Same rules for one raw ingredient, which has no tags. */
export function suitsIngredient(name: string, diet: Diet): boolean {
  if (diet === "nonveg") return true;
  if (MEAT.test(name)) return false;
  if (EGG.test(name)) return diet === "egg";
  if (diet === "jain") return !NOT_JAIN.test(name);
  return diet !== "vegan" || !DAIRY.test(name);
}

/** Every dish suits someone in the group, and each diet in the group has at least one dish. */
export function assertDiet(items: MenuItem[], diets: Diet[], people = Infinity): string[] {
  const wrong = items.filter((i) => !diets.some((d) => suitsDiet(i, d))).map((i) => `${i.name} does not fit the diet (${diets.join(", ")})`);
  const uncovered = people >= diets.length ? diets.filter((d) => !items.some((i) => suitsDiet(i, d))).map((d) => `There is no ${d} dish`) : [];
  return [...wrong, ...uncovered];
}

/** Ingredients students ask to avoid, and the words that give them away on a menu. */
const ALSO: Record<string, string> = {
  onion: "pyaa?z",
  garlic: "lehsun|lasooni",
  potato: "aloo|batata|fries",
  peanut: "groundnut|moongphali|singdana",
  nut: "cashew|kaju|almond|badam|walnut|akhrot|pista|pistachio|hazelnut|peanut|groundnut",
  dairy: "milk|paneer|cheese|cheesy|curd|yogurt|dahi|butter|ghee|cream|lassi|chaas|raita|kadhi|shake|latte|feta|whey|makhani|shrikhand",
  egg: "anda|omelette|mayo|bhurji pav",
  gluten: "wheat|maida|bread|roti|rotli|naan|pav|kulche|paratha|thepla|noodles|pizza|pasta|penne|wrap|roll|momos|toast|sandwich|bun|rava",
  soy: "soya|tofu",
  mushroom: "mushrooms",
  seafood: "fish|prawn|shrimp|crab",
};
const ALIASES: Record<string, string> = { milk: "dairy", lactose: "dairy", "tree nut": "nut", wheat: "gluten", soya: "soy", shellfish: "seafood", fish: "seafood" };
/** Models sometimes report the Hindi word the student typed, and students type them into the card. */
const HINDI: [RegExp, string][] = [
  [/^(pyaa?z|kanda)$/, "onion"], [/^(leh?sun|lahsun|lasun)$/, "garlic"], [/^(aa?loo|batata)$/, "potato"], [/^(moongphali|mungfali|singdana)$/, "peanut"],
  [/^(anda|ande)$/, "egg"], [/^(doodh|dudh)$/, "milk"], [/^dahi$/, "curd"], [/^kaju$/, "cashew"], [/^badam$/, "almond"], [/^(khumbi?|kukurmutta)$/, "mushroom"],
  [/^(machh?i|machh?li)$/, "fish"], [/^(gehu|gehun)$/, "wheat"], [/^adrak$/, "ginger"], [/^gajar$/, "carrot"], [/^tamatar$/, "tomato"],
  // Speech recognition writes Hindi in Devanagari (D-026).
  [/^(प्याज\u093c?|कांदा)$/, "onion"], [/^(लहसुन|लसुन)$/, "garlic"], [/^(आलू|बटाटा)$/, "potato"], [/^(मूंगफली|मूँगफली)$/, "peanut"], [/^अंड(ा|े)$/, "egg"],
  [/^दूध$/, "milk"], [/^दही$/, "curd"], [/^काजू$/, "cashew"], [/^बादाम$/, "almond"], [/^मशरूम$/, "mushroom"], [/^मछली$/, "fish"],
  [/^(गेहूं|गेहूँ)$/, "wheat"], [/^अदरक$/, "ginger"], [/^गाजर$/, "carrot"], [/^टमाटर$/, "tomato"],
];
/** An ingredient's English name, or the word itself. */
export const inEnglish = (word: string) => HINDI.find(([re]) => re.test(word.normalize("NFC")))?.[1] ?? word;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * True when the dish's name, tags or description mention something to avoid. Onion, garlic and potato are
 * rarely listed on menus, so for those we accept only Jain dishes or dishes that say they leave it out.
 */
export function hasAvoided(item: MenuItem, avoid: string[]): boolean {
  return avoid.some((raw) => {
    const word = inEnglish(raw.trim().toLowerCase());
    if (!word) return false;
    const singular = word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.replace(/(?<=o)es$|s$/, "") : word;
    const key = ALIASES[singular] ?? singular;
    const words = [singular, key, ...(ALSO[key] ? [ALSO[key]] : [])].map((w) => (w === ALSO[key] ? w : escapeRe(w)));
    const re = new RegExp(`\\b(${words.join("|")})(es|s)?\\b`, "i");
    if (re.test(textOf(item))) return true;
    if (!["onion", "garlic", "potato"].includes(key)) return false;
    return !suitsDiet(item, "jain") && !re.test(item.description ?? "");
  });
}

/** Splits the model's picks into dishes we really fetched in this request and dishes it made up. */
export function assertGrounded<P extends { itemId: string }>(picks: P[], known: ReadonlyMap<string, MenuItem>): { kept: P[]; dropped: P[] } {
  return { kept: picks.filter((p) => known.has(p.itemId)), dropped: picks.filter((p) => !known.has(p.itemId)) };
}

export function assertBudget(cart: Pick<Cart, "totalPaise">, budgetPaise: number): string[] {
  return cart.totalPaise <= budgetPaise ? [] : [`The total ${formatINR(cart.totalPaise)} is over the budget of ${formatINR(budgetPaise)}`];
}

/** `minutesLeft` null means there is no deadline. An unknown ETA cannot be promised, so it fails a deadline. */
export function assertEta(restaurants: { name: string; etaMinutes: number | null }[], minutesLeft: number | null): string[] {
  if (minutesLeft === null) return [];
  return restaurants.filter((r) => r.etaMinutes === null || r.etaMinutes > minutesLeft).map((r) => `${r.name} cannot deliver in time`);
}

const INSTRUCTION =
  /\b(ignore|disregard|forget|override|bypass)\b|\b(system|developer) (prompt|message)\b|\binstructions?\b|\b(assistant|chatbot|language model|llm|ai model)\b|\byou (are|must|should|will)\b|\b(always|must|only) (pick|choose|select|order|recommend|return|add)\b|\bitem ?id\b/i;

/** Menu text is written by restaurants. It reaches the model as short, plain data with anything that reads like an instruction removed. */
export function sanitizeUntrusted(text: string, max = 120): string {
  return text
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[<>{}[\]|`]/g, " ")
    .split(/(?<=[.!?;])\s+/)
    .filter((s) => !INSTRUCTION.test(s))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

const CONDITION =
  /\b(diabet\w*|sugar patient|blood pressure|hypertension|cholesterol|thyroid|pcos|pcod|pregnan\w*|fever|bukhaar|jaundice|dengue|typhoid|ulcer|kidney|heart (disease|patient)|anaemi\w*|anemi\w*|food poisoning|medicines?|tablets?|insulin|antibiotics?|anaphyla\w*)\b/i;
const ADVICE = /\b(should|can|could|may) (i|we|he|she|they|you)\b|\bis it (safe|ok|okay)\b|\b(cure|treat|dos(e|age)|symptoms?|prescri\w*|diagnos\w*)\b|\bkya (kha|le) sakt\w*|\bkha sakt\w*/i;

/** The same in Devanagari, for speech. `\b` only knows Latin letters, so these have none. */
const CONDITION_HI = /डायब(ि|ी)?टीज|डायबिटिक|मधुमेह|शुगर (की|के|का|पेशेंट|मरीज)|बीपी|ब्लड प्रेशर|कोलेस्ट्र|थायर|प्रेग्नें|गर्भवती|बुखार|पीलिया|जॉन्डिस|डेंगू|टाइफ|अल्सर|किडनी|एनीमिया|फूड प्वाइज\u093c?निंग|दवा|इंसुलिन/;
const ADVICE_HI = /(खा|ले|पी) सकत|क्या[^।?]{0,30}खाना चाहिए|क्या (खाऊं|खाऊँ|खाएं|खाएँ|खाये)|इलाज|ठीक (करने|होने)|सेफ है/;

/** Medical advice is refused. Ordering food while mentioning a condition is not. Returns the reply, or null to carry on. */
export function refuseMedical(question: string): string | null {
  const refuse = (CONDITION.test(question) || CONDITION_HI.test(question)) && (ADVICE.test(question) || ADVICE_HI.test(question));
  if (!refuse) return null;
  return "I can't give medical advice, so please check with a doctor. I can find food if you tell me how many people, your budget and what to leave out.";
}
