/**
 * Hostel Pass engine, wallet, ranking, Wrapped, economics, ops.
 * Owner: Arpita (D4). Changes need a DECISIONS.md entry.
 */
import { z } from "zod";
import { Diet, IsoDate, IsoDateTime, Paise, Persona, ResidenceType } from "./common";

export const UserProfile = z.object({
  id: z.string(),
  persona: Persona,
  name: z.string(),
  year: z.number().int().min(1).max(5).nullable(),
  residenceType: ResidenceType,
  diet: Diet,
  proteinGoal: z.boolean(),
  hostelId: z.string().nullable(),
  dropPointId: z.string().nullable(),
  studentVerified: z.boolean(),
  onboarded: z.boolean(),
});
export type UserProfile = z.infer<typeof UserProfile>;

export const UpdateProfileRequest = UserProfile.pick({
  year: true,
  residenceType: true,
  diet: true,
  proteinGoal: true,
}).partial().extend({ onboarded: z.boolean().optional() });

export const PersonaSummary = z.object({
  persona: Persona,
  name: z.string(),
  description: z.string(),
  residenceType: ResidenceType.nullable(),
  diet: Diet.nullable(),
});

export const Plan = z.object({
  id: z.string(),
  name: z.string(),
  tier: z.enum(["basic", "protein"]),
  slots: z.enum(["lunch_dinner", "dinner_only"]),
  mealsPerMonth: z.number().int(),
  pricePerMealPaise: Paise,
  passFeePaise: Paise,
});
export type Plan = z.infer<typeof Plan>;

export const SubscriptionStatus = z.enum(["active", "paused", "cancelled"]);
export const Subscription = z.object({
  id: z.string(),
  userId: z.string(),
  planId: z.string(),
  status: SubscriptionStatus,
  startsOn: IsoDate,
  endsOn: IsoDate,
});
export type Subscription = z.infer<typeof Subscription>;

export const SubscribeRequest = z.object({ planId: z.string() });
export const SubscriptionAction = z.object({ action: z.enum(["pause", "resume", "cancel"]), until: IsoDate.optional() });

export const MealSlot = z.enum(["lunch", "dinner"]);
export const MealStatus = z.enum(["planned", "skipped", "late_skip", "delivered", "missed"]);

export const PlanMeal = z.object({
  id: z.string(),
  date: IsoDate,
  slot: MealSlot,
  slotStartsAt: IsoDateTime,
  dishId: z.string().nullable(),
  dishName: z.string().nullable(),
  kitchenName: z.string().nullable(),
  pricePaise: Paise,
  status: MealStatus,
});
export type PlanMeal = z.infer<typeof PlanMeal>;

export const BatchPreview = z.object({
  dropPointId: z.string(),
  date: IsoDate,
  slot: MealSlot,
  booked: z.number().int(),
  belowMinimum: z.boolean(),
});

export const PlanWeek = z.object({
  week: z.string().regex(/^\d{4}-W\d{2}$/),
  picksCloseAt: IsoDateTime,
  picksOpen: z.boolean(),
  meals: z.array(PlanMeal),
  batches: z.array(BatchPreview),
});
export type PlanWeek = z.infer<typeof PlanWeek>;

export const PicksRequest = z.object({
  picks: z.array(z.object({ date: IsoDate, slot: MealSlot, dishId: z.string() })).default([]),
  signals: z.array(z.object({ dishId: z.string(), signal: z.literal("skip") })).default([]),
});

export const WalletKind = z.enum([
  "skip_credit",
  "late_skip_credit",
  "redeem_food",
  "redeem_dineout",
  "boost",
  "expire",
  "refund",
]);

export const SkipResult = z.object({
  mealId: z.string(),
  creditPaise: Paise,
  kind: z.enum(["skip_credit", "late_skip_credit"]),
  suggestSmallerPlan: z.boolean(),
});
export type SkipResult = z.infer<typeof SkipResult>;

export const WalletEntry = z.object({
  id: z.string(),
  amountPaise: Paise,
  kind: WalletKind,
  refId: z.string().nullable(),
  expiresAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
});
export type WalletEntry = z.infer<typeof WalletEntry>;

export const WalletSummary = z.object({
  balancePaise: Paise,
  expiringSoon: z.object({ amountPaise: Paise, on: IsoDate }).nullable(),
  nonCashable: z.literal(true),
});
export type WalletSummary = z.infer<typeof WalletSummary>;

export const RedeemRequest = z.object({
  target: z.enum(["food", "dineout"]),
  orderAmountPaise: Paise.positive(),
  guests: z.number().int().min(1).max(40).optional(),
  idempotencyKey: z.string().min(8),
});
export const RedeemResult = z.object({
  appliedPaise: Paise,
  boostPaise: Paise,
  remainingBalancePaise: Paise,
});
export type RedeemResult = z.infer<typeof RedeemResult>;

export const RankedDish = z.object({
  id: z.string(),
  source: z.enum(["swiggy", "kitchen"]),
  name: z.string(),
  restaurantName: z.string(),
  restaurantId: z.string().nullable(),
  finalPricePaise: Paise,
  originalPricePaise: Paise.nullable(),
  proteinG: z.number(),
  kcal: z.number().nullable(),
  dietTags: z.array(Diet),
  gramsPer10Rupees: z.number(),
  nutritionSource: z.enum(["label", "estimate"]),
  distanceKm: z.number().nullable(),
});
export type RankedDish = z.infer<typeof RankedDish>;

export const RankedQuery = z.object({
  diet: Diet.optional(),
  maxPrice: z.coerce.number().int().optional(), // rupees
  meal: z.coerce.boolean().default(true),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const RankedResponse = z.object({
  items: z.array(RankedDish),
  excluded: z.object({
    noNutrition: z.number().int(),
    dietUnconfirmed: z.number().int(),
    belowMealKcal: z.number().int(),
    overPrice: z.number().int(),
  }),
  relaxed: z.object({ field: z.enum(["maxPrice", "distance"]), from: z.number(), to: z.number() }).nullable(),
});
export type RankedResponse = z.infer<typeof RankedResponse>;

export const Wrapped = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  campusFallback: z.boolean(),
  topDish: z.string().nullable(),
  passMeals: z.number().int(),
  proteinTotalG: z.number(),
  savedVsSoloPaise: Paise,
  creditEarnedPaise: Paise,
  creditUsedPaise: Paise,
  campusPercentile: z.number().min(0).max(100).nullable(),
  nextMilestone: z.string().nullable(),
});
export type Wrapped = z.infer<typeof Wrapped>;

export const Milestone = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  progress: z.number().int(),
  target: z.number().int(),
  rewardText: z.string(),
  unlockedAt: IsoDateTime.nullable(),
});
export type Milestone = z.infer<typeof Milestone>;

export const EconomicsScenario = z.enum(["solo", "pass", "window", "pool"]);
export const EconomicsLine = z.object({ label: z.string(), paise: Paise, source: z.string() });
export const EconomicsBreakdown = z.object({
  scenario: EconomicsScenario,
  foodPaise: Paise,
  batchSize: z.number().int().nullable(),
  lines: z.array(EconomicsLine),
  contributionPaise: Paise,
});
export type EconomicsBreakdown = z.infer<typeof EconomicsBreakdown>;

export const OpsDashboard = z.object({
  activeSubscribers: z.number().int(),
  onTimeDropRate: z.number(),
  skipRate: z.number(),
  creditRedeemed30dRate: z.number(),
  contributionPerMealPaise: Paise,
  poolsToday: z.number().int(),
  windowsToday: z.number().int(),
  batches: z.array(BatchPreview.extend({ merged: z.boolean() })),
  alerts: z.array(z.object({ level: z.enum(["info", "warning", "critical"]), text: z.string() })),
});
export type OpsDashboard = z.infer<typeof OpsDashboard>;

export const KitchenStatus = z.enum(["applied", "audit", "trial", "live", "paused"]);
export const Kitchen = z.object({
  id: z.string(),
  name: z.string(),
  fssaiNumber: z.string().nullable(),
  licenceTier: z.enum(["basic", "state"]).nullable(),
  status: KitchenStatus,
  dailyCap: z.number().int(),
  rating: z.number().nullable(),
});
export type Kitchen = z.infer<typeof Kitchen>;
