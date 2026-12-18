import type { Plan, Subscription } from "@/contracts/engine";
import { getDb } from "../client";
import type { DbPlan, DbPlanMeal, DbSubscription } from "../types";

export function toPlanContract(p: DbPlan): Plan {
  return {
    id: p.id,
    name: p.name,
    tier: p.tier,
    slots: p.slots,
    mealsPerMonth: p.mealsPerMonth,
    pricePerMealPaise: p.pricePerMealPaise,
    passFeePaise: p.passFeePaise,
  };
}

export function toSubscriptionContract(s: DbSubscription): Subscription {
  return {
    id: s.id,
    userId: s.userId,
    planId: s.planId,
    status: s.status,
    startsOn: s.startsOn,
    endsOn: s.endsOn,
  };
}

export async function listPlans(): Promise<DbPlan[]> {
  return getDb().listPlans();
}

export async function getPlanById(id: string): Promise<DbPlan | null> {
  return getDb().getPlanById(id);
}

export async function getUserSubscription(userId: string): Promise<DbSubscription | null> {
  return getDb().getActiveOrLatestSubscription(userId);
}

export async function listPlanMeals(filter?: {
  subscriptionId?: string;
  userId?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<DbPlanMeal[]> {
  return getDb().listPlanMeals(filter);
}
