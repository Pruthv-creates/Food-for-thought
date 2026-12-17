/**
 * Rough nutrition for a dish (D-030). Pure code, shared by the API and the screens.
 * A number the restaurant lists always wins. Otherwise we take typical values per 100 g for that kind of dish,
 * times the portion, and give a range, because recipes differ. It is shown as "our estimate", never as a fact.
 */
import type { MenuItem } from "@/contracts/swiggy";

export type Range = [low: number, high: number];
export type Nutrition = {
  /** listed: the restaurant's own numbers. estimate: ours. */
  source: "listed" | "estimate";
  kcal: Range;
  proteinG: Range | null;
  carbsG: Range | null;
  fatG: Range | null;
  /** The portion the numbers are for. null when only the restaurant knows. */
  grams: number | null;
  /** How many people that portion feeds. 1 for a normal portion. */
  servings: number;
};
type Dish = Pick<MenuItem, "name" | "description" | "category" | "kcal" | "proteinG">;

/** Recipes and portions differ by about this much either way. */
const SPREAD = 0.2;
const ONE_SERVING_G = 400;
/** Less than this in a menu text is an ingredient ("30 g protein"), not the portion. */
const MIN_WEIGHT_G = 100;

/** [name, kcal, protein, carbs, fat per 100 g cooked, usual portion in g, one piece in g]. The first match counts, so special dishes come first. */
type Row = [RegExp, number, number, number, number, number, number?];
const MEAT = "chicken|mutton|keema|fish|prawns?";
const both = (a: string, b: string) => new RegExp(`(?=.*\\b(?:${a})\\b)(?=.*\\b(?:${b})\\b)`, "i");
const any = (a: string) => new RegExp(`\\b(?:${a})\\b`, "i");
/** Exported for its test: protein, carbs and fat must add up to the calories. */
export const TABLE: Row[] = [
  // Drinks and sweets
  [any("shakes?|smoothies?|lassi|cold coffee|latte"), 90, 3.3, 13.5, 2.5, 320],
  [any("cutting chai"), 55, 1.5, 8, 1.9, 100],
  [any("chai|tea|coffee"), 55, 1.5, 8, 1.9, 150, 120],
  [any("chaas|buttermilk"), 32, 1.6, 3.2, 1.4, 220],
  [any("juice|soda|cooler|lemonade"), 46, 0.4, 11, 0.1, 280],
  [any("yogh?urt|parfait|curd(?! rice)"), 110, 6, 14, 3.3, 240],
  [any("raita"), 65, 3, 6, 3.2, 150],
  [any("gulab jamun|rasgulla|jalebi"), 320, 5, 48, 12, 100, 50],
  [any("brownies?|cakes?|pastry|cookies?|donuts?"), 400, 5, 52, 20, 90],
  [any("puran poli"), 320, 5, 57, 8, 150, 75],
  [any("ice cream|kulfi|phirni|kheer|basundi|shrikhand|meetha|halwa"), 230, 5, 34, 8, 130],
  // Salads
  [both("salad", MEAT), 130, 11, 6, 7, 300],
  [both("salad", "paneer|tofu|feta|egg"), 135, 7.5, 8, 8, 270],
  [any("salad|sprouts?"), 85, 4, 12, 2.5, 230],
  // Rice dishes
  [both("biryani|pulao", MEAT), 170, 9, 20, 6, 400],
  [both("biryani|pulao", "egg|paneer"), 170, 6, 21, 7, 400],
  [any("biryani|pulao"), 150, 3.5, 24, 4.5, 400],
  [both("fried rice|schezwan rice", MEAT), 165, 7, 23, 5, 350],
  [any("fried rice|schezwan rice"), 155, 4, 25, 4.5, 350],
  [both("rice|chawal|bowl|box", MEAT), 150, 8.5, 17, 5.5, 420],
  [both("rice|chawal|bowl|box", "paneer|tofu|soya|egg|anda"), 155, 7, 18, 6, 420],
  [any("(?:rajma|chole|dal|kadhi|curry).*(?:rice|chawal|box|bowl)|bowl|box"), 130, 4.5, 20, 3.5, 420],
  [any("khichdi"), 115, 4, 18, 3, 380],
  [any("rice"), 140, 3, 27, 2.5, 280],
  // Momos, noodles, pizza, bread-based
  [both("momos?|dumplings?", "fried|kurkure"), 250, 7, 27, 13, 220, 28],
  [both("momos?|dumplings?", MEAT), 170, 9.5, 21, 5.5, 220, 28],
  [any("momos?|dumplings?"), 160, 5.5, 25, 4, 220, 28],
  [both("thukpa", MEAT), 90, 6, 10.5, 2.7, 450],
  [any("thukpa"), 80, 3, 12.5, 2, 450],
  [both("soup", MEAT), 48, 3.3, 5, 1.6, 300],
  [any("soup"), 42, 1.4, 6.5, 1.2, 300],
  [both("noodles|chow ?mein|maggi|pasta|penne", MEAT), 165, 8, 21, 5.5, 350],
  [any("noodles|chow ?mein|maggi|pasta|penne|spaghetti"), 160, 4.5, 24, 5, 350],
  [both("pizza", MEAT), 260, 13, 29, 10, 230],
  [any("pizza"), 260, 10.5, 32, 10, 230],
  [any("burgers?"), 245, 10, 27, 11, 190],
  [both("rolls?|wraps?|frankie|shawarma", MEAT), 215, 11, 24, 8, 220],
  [any("rolls?|wraps?|frankie"), 215, 7, 28, 8.5, 220],
  [any("sandwich(?:es)?|toast|bun"), 240, 8, 30, 10, 170],
  [any("vada ?pav"), 285, 7, 40, 11, 130, 130],
  [any("pav bhaji"), 165, 4.5, 24, 6, 350],
  [any("garlic bread(?:sticks?)?|breadsticks?"), 330, 9, 41, 14.5, 150],
  [any("samosas?|kachori|pakod\\w*|bhajiya?"), 300, 5.5, 32, 17, 160, 80],
  [any("saag"), 130, 4.5, 16, 5.5, 400],
  [any("chole bhature|puri"), 255, 7, 33, 10.5, 350],
  [any("kulche|kulcha"), 210, 7, 30, 7, 350],
  [any("thepla"), 300, 8, 42, 11, 160, 40],
  [any("parathas?"), 285, 6.5, 40, 11, 160, 80],
  [any("naan"), 300, 8, 50, 7.5, 90, 90],
  [any("roti|chapati|phulka"), 260, 8.5, 50, 3, 45, 45],
  [any("fries"), 305, 3.5, 40, 15, 150],
  [any("chilli potato(?:es)?"), 215, 3, 32, 8.5, 230],
  // South Indian
  [any("idli"), 110, 4, 20, 1.5, 300, 100],
  [any("medu vada"), 290, 9, 30, 15, 120, 60],
  [any("dosa|uttapam|pesarattu"), 165, 4.5, 26, 5, 200],
  [any("poha|upma"), 150, 3.5, 25, 4.5, 250],
  [any("thali"), 150, 4.5, 21, 5.5, 600],
  // Eggs
  [both("omelettes?|omelets?|bhurji|egg", "pav|bread"), 190, 8.5, 18, 9.5, 230],
  [any("egg whites?"), 60, 10.5, 1, 1.5, 140, 35],
  [both("omelettes?|omelets?", MEAT), 165, 14, 2, 11, 200],
  [any("omelettes?|omelets?|boiled eggs?|egg bhurji|anda"), 155, 12, 1.5, 11, 150, 50],
  // Chicken, fish and mutton
  [both("chilli|65|lollipop|crispy|fried|manchurian", MEAT), 225, 17, 12, 12, 230],
  [both("tandoori|grilled|tikka(?! masala)|seekh|kebabs?", MEAT), 165, 23, 3, 7, 260, 45],
  [any("butter chicken|chicken makhani|chicken tikka masala|murgh makhani"), 155, 11, 6, 10, 320],
  [both("mutton|rogan josh|nihari", "mutton|rogan josh|nihari"), 165, 12, 5, 11, 300],
  [any(MEAT), 145, 13, 5, 8, 300],
  // Paneer, dal and vegetables
  [any("paneer tikka(?! masala)"), 225, 14, 6, 16, 190, 32],
  [any("chilli paneer|paneer bhurji"), 220, 11, 10, 15, 220],
  [any("paneer|malai kofta"), 190, 8, 8, 14, 300],
  [any("dal makhani"), 130, 6, 14, 5.5, 300],
  [any("dal|rajma|chole|chana|sambar"), 115, 6, 15, 3.5, 300],
  [any("tofu|soya"), 130, 10, 8, 6.5, 300],
  [any("manchurian"), 150, 3.5, 18, 7.5, 280],
  [any("undhiyu|bhindi|aloo|gobi|sabzi|salan|kofta|mushroom|falafel|hummus"), 135, 4.5, 13, 7, 250],
];

const SIZES: [RegExp, number][] = [[/\b(mini|small|quarter)\b/i, 0.6], [/\bhalf\b/i, 0.8], [/\bfamily\b/i, 2.5], [/\b(large|jumbo|full)\b/i, 1.5]];

/** "1 kg", "500 g", "8 pcs" or "Mini" in the name, else the usual portion. */
function portion(text: string, usual: number, piece?: number): number {
  const weight = /(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|gms|grams?)\b/i.exec(text);
  const grams = weight ? Number(weight[1]) * (/^k/i.test(weight[2]) ? 1000 : 1) : 0;
  if (grams >= MIN_WEIGHT_G) return grams;
  const pieces = /(\d+)\s*(?:pcs?|pieces?|eggs?|whites|cups?)\b/i.exec(text);
  if (pieces && piece) return Number(pieces[1]) * piece;
  return usual * (SIZES.find(([re]) => re.test(text))?.[1] ?? 1);
}

const about = (value: number, step: number): Range => [1 - SPREAD, 1 + SPREAD].map((f) => Math.round((value * f) / step) * step) as Range;

/** null when we know nothing useful about this kind of dish: no number is better than an invented one. */
export function nutritionOf(dish: Dish): Nutrition | null {
  if (dish.kcal !== null) {
    const protein = dish.proteinG;
    return { source: "listed", kcal: [dish.kcal, dish.kcal], proteinG: protein === null ? null : [protein, protein], carbsG: null, fatG: null, grams: null, servings: 1 };
  }
  // The name decides. The category helps only when the name says nothing, as in "Veg Seekh" under "Rolls".
  const row = TABLE.find(([re]) => re.test(dish.name)) ?? TABLE.find(([re]) => re.test(dish.category ?? ""));
  if (!row) return null;
  const [, kcal, protein, carbs, fat, usual, piece] = row;
  const grams = Math.round(portion(`${dish.name} ${dish.description ?? ""}`, usual, piece) / 10) * 10;
  if (grams < 20 || grams > 5000) return null;
  const total = (per100: number) => (per100 * grams) / 100;
  return {
    source: "estimate", kcal: about(total(kcal), 10), proteinG: about(total(protein), 1), carbsG: about(total(carbs), 1), fatG: about(total(fat), 1),
    grams, servings: grams > ONE_SERVING_G * 1.75 ? Math.round(grams / ONE_SERVING_G) : 1,
  };
}

/** Middle of the range for one person, to compare two dishes. */
export const perPerson = (n: Nutrition) => ({ kcal: middle(n.kcal) / n.servings, proteinG: n.proteinG && middle(n.proteinG) / n.servings });
export const middle = ([low, high]: Range) => (low + high) / 2;
