/**
 * AI contracts: Campus Concierge, Reel to Order, evals.
 * Owner: Pruthvi (D3). Changes need a DECISIONS.md entry.
 */
import { z } from "zod";
import { Diet, IsoDateTime, Paise } from "./common";
import { Cart, DineoutRestaurant, DineoutSlot, InstamartProduct, MenuItem, Restaurant } from "./swiggy";

export const ClarifyingQuestion = z.object({
  text: z.string(),
  options: z.array(z.string()).length(3),
});

export const ConstraintCard = z.object({
  people: z.number().int().min(1).max(40).nullable(),
  budgetTotalPaise: Paise.nullable(),
  /** Set when the student gave a per-head budget ("₹150 each"). The total is then this × people (D-016). */
  budgetPerPersonPaise: Paise.nullable().default(null),
  /** Always true: budgets include delivery, platform fee and taxes. */
  budgetIncludesFees: z.literal(true),
  diet: z.array(Diet),
  proteinPreference: z.enum(["high", "normal"]),
  /** Allergies and ingredients to avoid ("no onion"). */
  allergies: z.array(z.string()),
  deliverBy: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(), // "20:00" IST, or null
  deliverTo: z.enum(["hostel_gate", "drop_point", "college_gate", "other"]),
  cuisineHints: z.array(z.string()),
  /** Names of the fields above that the student did not give. */
  missing: z.array(z.string()),
  clarifyingQuestion: ClarifyingQuestion.optional(),
});
export type ConstraintCard = z.infer<typeof ConstraintCard>;

export const ConciergeParseRequest = z.object({
  message: z.string().trim().min(1).max(500),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(500) })).max(20).default([]),
});

/** POST /api/ai/transcribe: a recording → text, for browsers without working speech recognition (D-029). */
export const TranscribeLang = z.enum(["hi", "en"]);
export const Transcript = z.object({ text: z.string() });
export type Transcript = z.infer<typeof Transcript>;

export const PersonShare = z.object({
  personLabel: z.string(),
  sharePaise: Paise,
  itemIds: z.array(z.string()),
});
export type PersonShare = z.infer<typeof PersonShare>;

export const ConciergeStatus = z.enum(["ok", "over_budget", "too_late", "no_match"]);

export const ConciergeProposal = z.object({
  status: ConciergeStatus,
  cart: Cart.nullable(),
  shares: z.array(PersonShare),
  explanation: z.string(),
  /** Must always be empty when status = ok. */
  violations: z.array(z.string()),
  confirmToken: z.string().nullable(),
  bestUnderBudget: Cart.nullable().default(null),
  cheapestThatFits: Cart.nullable().default(null),
  /** Details the cart does not carry (diet tags, protein) for every dish in the carts above (D-018). */
  dishes: z.array(MenuItem).default([]),
  restaurants: z.array(Restaurant).default([]),
  /** Things the student should know: an assumed diet, unlisted protein, allergy advice. */
  notes: z.array(z.string()).default([]),
  /** too_late only: the earliest "HH:MM" IST we can deliver by. */
  earliestBy: z.string().nullable().default(null),
});
export type ConciergeProposal = z.infer<typeof ConciergeProposal>;

export const ConciergePlanRequest = z.object({
  constraints: ConstraintCard,
  /** Replace one dish in the current cart instead of planning again. `seen`: dishes already offered (D-018). */
  swap: z.object({ itemId: z.string().min(1).max(80), seen: z.array(z.string().max(80)).max(50).default([]) }).optional(),
});
export type ConciergePlanRequest = z.infer<typeof ConciergePlanRequest>;

export const ReelOutcome = z.enum(["same_restaurant", "nearby_match", "dineout", "recipe", "no_food", "unsure"]);
export type ReelOutcome = z.infer<typeof ReelOutcome>;

/** What the reel shows, as read once by the AI. Sending it back searches again with other filters, without the AI (D-028). */
export const ReelSeen = z.object({
  subject: z.enum(["dish", "recipe", "place", "not_food"]),
  dishName: z.string().max(80).nullable(),
  dishKind: z.enum(["veg", "egg", "nonveg", "unknown"]),
  cuisine: z.string().max(60).nullable(),
  visibleText: z.string().max(400),
  restaurantName: z.string().max(80).nullable(),
  locationText: z.string().max(100).nullable(),
  city: z.string().max(60).nullable(),
  ingredients: z.array(z.string().max(60)).max(12),
  guesses: z.array(z.string().max(60)).max(3),
  confidence: z.number().min(0).max(1),
});
export type ReelSeen = z.infer<typeof ReelSeen>;

const ReelDish = z.object({ restaurant: Restaurant, item: MenuItem });

export const ReelMatch = z.object({
  outcome: ReelOutcome,
  dishName: z.string().nullable(),
  restaurantName: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  guesses: z.array(z.string()).max(3),
  sameRestaurant: z.object({ restaurant: Restaurant, item: MenuItem, nearestMatch: z.boolean() }).nullable(),
  /** Sorted by price, at most 5. `nearestMatch`: similar, but not the dish in the reel (D-019). */
  nearby: z.array(z.object({ restaurant: Restaurant, item: MenuItem, nearestMatch: z.boolean().default(false) })),
  dineout: z.object({ restaurant: DineoutRestaurant, slots: z.array(DineoutSlot) }).nullable(),
  /** totalPaise includes deliveryFeePaise. `missing`: ingredients Instamart does not have (D-019). */
  recipeCart: z
    .object({
      items: z.array(z.object({ product: InstamartProduct, quantity: z.number().int() })),
      totalPaise: Paise,
      deliveryFeePaise: Paise.default(0),
      missing: z.array(z.string()).default([]),
    })
    .nullable(),
  saveToEatlist: z.object({ name: z.string(), city: z.string().nullable() }).nullable(),
  dietNote: z.string().nullable(),
  /** Nothing like the reel fits the diet: dishes that do fit, although they are something else (D-028). */
  alsoFits: z.array(ReelDish).default([]),
  /** null when not asked for. `why` is a fact from the menu, such as "Grilled, 430 kcal" (D-028). */
  healthier: z.array(ReelDish.extend({ why: z.string() })).nullable().default(null),
  seen: ReelSeen.nullable().default(null),
});
export type ReelMatch = z.infer<typeof ReelMatch>;

export const ReelTextRequest = z.object({
  /** Never opened by the server: without a caption it gives `unsure` (D-019). */
  link: z.string().url().max(2000).optional(),
  caption: z.string().max(2000).optional(),
  /** A tapped guess or a typed dish name. Skips the AI (D-019). */
  dish: z.string().trim().min(2).max(80).optional(),
  /** The diet chosen on the screen, or saved in the profile. Without it the persona decides (D-025, D-028). */
  diet: Diet.optional(),
  /** Also look for lighter dishes (D-028). */
  healthier: z.boolean().optional(),
  /** `seen` from an earlier answer, to change a filter. Skips the AI (D-028). */
  seen: ReelSeen.optional(),
});
export type ReelTextRequest = z.infer<typeof ReelTextRequest>;

/** One kind of check, counted over every case it applies to (D-022). */
export const EvalCheck = z.object({
  name: z.string(),
  label: z.string(),
  /** understanding: did the AI read the request? cart: does the food keep the rules? */
  group: z.enum(["understanding", "cart"]),
  passed: z.number().int(),
  total: z.number().int(),
});
export type EvalCheck = z.infer<typeof EvalCheck>;

export const EvalRun = z.object({
  id: z.string(),
  runAt: IsoDateTime,
  /** model: a real AI answered. recorded: scripted answers, so it only tests our own code (D-022). */
  mode: z.enum(["model", "recorded"]).default("recorded"),
  model: z.string().default(""),
  /** Cases that were scored. */
  total: z.number().int(),
  /** Cases the AI could not answer (busy or out of quota). They are not in any rate. */
  notRun: z.number().int().default(0),
  successRate: z.number(),
  inventedDishRate: z.number(),
  violationRate: z.number(),
  clarifyAccuracy: z.number(),
  avgToolCalls: z.number(),
  p50LatencyMs: z.number(),
  p95LatencyMs: z.number(),
  costPaisePerConversation: z.number(),
  failures: z.array(z.object({ caseId: z.string(), input: z.string(), reason: z.string() })),
  showcase: z.object({ caseId: z.string(), inventedDish: z.string(), caught: z.boolean() }).nullable(),
  checks: z.array(EvalCheck).default([]),
  /** Made-up dishes the AI answered with during the run. `inventedDishRate` counts the carts where one got through. */
  inventedByModel: z.number().int().default(0),
});
export type EvalRun = z.infer<typeof EvalRun>;
