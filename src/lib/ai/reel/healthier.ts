/**
 * "Healthier" for Reel to Order (D-028, D-030). Pure rules, no AI.
 * A dish counts as the better option when the menu says it is cooked lightly, or it is low in calories with good protein,
 * AND it beats the dish it stands next to. `why` says in what way. Numbers are the restaurant's or our estimate.
 */
import type { MenuItem } from "@/contracts/swiggy";
import { nutritionOf, perPerson } from "../nutrition";

export type Food = Pick<MenuItem, "name" | "description" | "category" | "kcal" | "proteinG">;

/** Searched on top of the dish itself. */
export const HEALTHIER_TERMS = ["grilled", "steamed", "tandoori", "salad", "bowl"];
export const MAX_KCAL = 650;
/** Less than this is a snack, not a better meal. */
const MIN_KCAL = 180;
const LOW_KCAL = 450;
const GOOD_PROTEIN_G = 15;
/** Smaller differences than these drown in the estimate. */
const LESS_KCAL = 100;
const MORE_PROTEIN_G = 5;

const HEAVY = /\b(fried|fry|fries|kurkure|crispy|crunchy|pakod\w*|bhaji\w*|bhature|puri|vada|butter|makhani|malai|ghee|chees[ey]+|cream\w*|alfredo|mayo\w*|caesar|korma|loaded|double|platter|65)\b/i;
const NOT_A_MEAL = /\b(drinks?|beverages?|desserts?|sweets?|shakes?|smoothies?|coffee|chai|tea|juices?|breads?|pav|sides?|dips?|raita)\b/i;
/** Read from the name first: "with a side of salad" in a description doesn't make a dish a salad. */
const SIGNS: [RegExp, string][] = [
  [/\bgrilled\b/i, "Grilled"],
  [/\bsteamed\b|\bidli\b/i, "Steamed"],
  [/\btandoori\b/i, "Cooked in a tandoor"],
  [/\b(boiled|poached)\b/i, "Boiled"],
  [/\begg whites?\b/i, "Egg whites only"],
  [/\bsprouts?\b/i, "Sprouts"],
  [/\b(millets?|quinoa|brown rice|oats|ragi|jowar|bajra)\b/i, "Whole grain"],
];
const SALAD = /\bsalads?\b/i;

const macros = (dish: Food) => {
  const n = nutritionOf(dish);
  return n && perPerson(n);
};
/** Protein per calorie, to sort by. */
export const proteinShare = (dish: Food) => {
  const n = macros(dish);
  return n?.proteinG ? n.proteinG / n.kcal : 0;
};

/** In what way `dish` is better for you than `instead`, or null when it isn't or nothing says so. */
export function whyHealthier(dish: Food, instead: Food | null): string | null {
  const text = `${dish.name}. ${dish.description ?? ""}`;
  if (HEAVY.test(text) || NOT_A_MEAL.test(`${dish.category ?? ""} ${dish.name}`)) return null;
  const mine = macros(dish);
  if (mine && (mine.kcal > MAX_KCAL || mine.kcal < MIN_KCAL)) return null;
  const sign = SALAD.test(dish.name) ? "Salad" : SIGNS.find(([re]) => re.test(text))?.[1];
  const lowAndFilling = mine && mine.kcal <= LOW_KCAL && (mine.proteinG ?? 0) >= GOOD_PROTEIN_G;
  if (!sign && !lowAndFilling) return null;

  const other = instead && macros(instead);
  if (!other || !mine) return sign ?? "Low in calories, with good protein";
  const less = other.kcal - mine.kcal;
  const more = (mine.proteinG ?? 0) - (other.proteinG ?? 0);
  const gains = [
    less >= LESS_KCAL && `${Math.round(less / 50) * 50} kcal less`,
    more >= MORE_PROTEIN_G && less > -LESS_KCAL && `${Math.round(more / 5) * 5} g more protein`,
  ].filter(Boolean);
  if (!gains.length) return null;
  const than = `about ${gains.join(" and ")} than ${instead!.name}`;
  return sign ? `${sign}, ${than}` : than[0].toUpperCase() + than.slice(1);
}
