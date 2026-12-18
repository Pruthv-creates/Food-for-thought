import type { z } from "zod";
import { EconomicsLine, EconomicsScenario } from "@/contracts/engine";
import type { EconomicsBreakdown } from "@/contracts/engine";
import { ECONOMICS_CONSTANTS } from "./constants";

type ScenarioType = z.infer<typeof EconomicsScenario>;
type EconomicsLineType = z.infer<typeof EconomicsLine>;

export interface PerOrderInput {
  scenario: ScenarioType;
  foodPaise: number;
  batchSize?: number;
  membersInPool?: number;
  commissionRateOverride?: number;
  singleDeliveryPaiseOverride?: number;
}

export function perOrder(input: PerOrderInput): EconomicsBreakdown {
  const C = ECONOMICS_CONSTANTS;
  const foodPaise = Math.max(100, Math.round(input.foodPaise));
  const commissionRate = input.commissionRateOverride ?? C.commissionRate.value;
  const singleDeliveryPaise = input.singleDeliveryPaiseOverride ?? C.singleDeliveryCostPaise.value;
  const batchRunCostPaise = singleDeliveryPaise * 2;

  const commissionPaise = Math.round(foodPaise * commissionRate);
  const paymentCostPaise = -Math.round(foodPaise * C.paymentCostRate.value);
  const lines: EconomicsLineType[] = [
    {
      label: `Commission (${Math.round(commissionRate * 100)}%)`,
      paise: commissionPaise,
      source: input.commissionRateOverride !== undefined ? "slider override" : C.commissionRate.source,
    },
  ];

  let effectiveBatchSize: number | null = null;

  if (input.scenario === "solo") {
    lines.push({
      label: "Platform fee (ex-GST)",
      paise: C.platformFeeExGstPaise.value,
      source: C.platformFeeExGstPaise.source,
    });
    lines.push({
      label: "Single rider delivery",
      paise: -singleDeliveryPaise,
      source:
        input.singleDeliveryPaiseOverride !== undefined
          ? "slider override"
          : C.singleDeliveryCostPaise.source,
    });
    lines.push({
      label: "Payment gateway (2%)",
      paise: paymentCostPaise,
      source: C.paymentCostRate.source,
    });
  } else if (input.scenario === "pass") {
    effectiveBatchSize = Math.max(1, Math.round(input.batchSize ?? C.defaultPassBatchSize.value));
    const passFeeShare = Math.round(C.passFeePaise.value / C.passMealsPerMonthAssumption.value);
    const riderShare = -Math.round(batchRunCostPaise / effectiveBatchSize);

    lines.push({
      label: "Hostel Pass fee share",
      paise: passFeeShare,
      source: `${C.passFeePaise.source} ÷ ${C.passMealsPerMonthAssumption.value} meals`,
    });
    lines.push({
      label: `Batched rider (÷${effectiveBatchSize})`,
      paise: riderShare,
      source: `${C.batchRunCostPaise.source} ÷ ${effectiveBatchSize} bags`,
    });
    lines.push({
      label: "Payment gateway (2%)",
      paise: paymentCostPaise,
      source: C.paymentCostRate.source,
    });
  } else if (input.scenario === "window") {
    effectiveBatchSize = Math.max(1, Math.round(input.batchSize ?? C.defaultWindowBatchSize.value));
    const riderShare = -Math.round(batchRunCostPaise / effectiveBatchSize);

    lines.push({
      label: "Drop Window fee",
      paise: C.windowFeePaise.value,
      source: C.windowFeePaise.source,
    });
    lines.push({
      label: `Batched rider (÷${effectiveBatchSize})`,
      paise: riderShare,
      source: `${C.batchRunCostPaise.source} ÷ ${effectiveBatchSize} orders`,
    });
    lines.push({
      label: "Payment gateway (2%)",
      paise: paymentCostPaise,
      source: C.paymentCostRate.source,
    });
  } else {
    // pool
    const members = Math.max(1, Math.round(input.membersInPool ?? input.batchSize ?? C.defaultPoolMembers.value));
    effectiveBatchSize = members;
    const poolTotalPaise = foodPaise * members;
    const tierDiscountRate =
      poolTotalPaise >= C.poolTier2ThresholdPaise.value
        ? C.poolTier2DiscountRate.value
        : poolTotalPaise >= C.poolTier1ThresholdPaise.value
          ? C.poolTier1DiscountRate.value
          : 0;
    const swiggyDiscountPaise = -Math.round(foodPaise * tierDiscountRate * C.poolSwiggyFundingShare.value);
    const platformFeeShare = Math.round(C.platformFeeExGstPaise.value / members);
    const riderShare = -Math.round(singleDeliveryPaise / members);

    lines.push({
      label: `Platform fee share (÷${members})`,
      paise: platformFeeShare,
      source: `${C.platformFeeExGstPaise.source} ÷ ${members}`,
    });
    lines.push({
      label: `Shared single delivery (÷${members})`,
      paise: riderShare,
      source: `${C.singleDeliveryCostPaise.source} ÷ ${members}`,
    });
    if (swiggyDiscountPaise !== 0) {
      lines.push({
        label: `Pool tier promo (Swiggy 50% share)`,
        paise: swiggyDiscountPaise,
        source: C.poolSwiggyFundingShare.source,
      });
    }
    lines.push({
      label: "Payment gateway (2%)",
      paise: paymentCostPaise,
      source: C.paymentCostRate.source,
    });
  }

  const contributionPaise = lines.reduce((sum, l) => sum + l.paise, 0);

  return {
    scenario: input.scenario,
    foodPaise,
    batchSize: effectiveBatchSize,
    lines,
    contributionPaise,
  };
}

export interface MonthlyPilotInput {
  subscribers: number;
  mealsPerSubscriber: number;
  windowsPerDay: number;
  ordersPerWindow: number;
  poolsPerDay: number;
  campuses?: number;
  passMealPricePaise?: number;
  windowOrderPricePaise?: number;
  poolOrderPricePaise?: number;
  passBatchSize?: number;
  commissionRateOverride?: number;
  singleDeliveryPaiseOverride?: number;
}

export interface MonthlyPilotPnl {
  campuses: number;
  passMealsPerMonth: number;
  windowOrdersPerMonth: number;
  poolOrdersPerMonth: number;
  passContributionPaise: number;
  windowContributionPaise: number;
  poolContributionPaise: number;
  totalContributionPaise: number;
  soloBaselineContributionPaise: number;
  netSwingVsSoloPaise: number;
}

export function monthly(input: MonthlyPilotInput): MonthlyPilotPnl {
  const campuses = Math.max(1, Math.round(input.campuses ?? 1));
  const passMealPricePaise = input.passMealPricePaise ?? 11000;
  const windowOrderPricePaise = input.windowOrderPricePaise ?? 9000;
  const poolOrderPricePaise = input.poolOrderPricePaise ?? 15000;

  // The same overrides as the per-order cards, so both halves of the screen agree
  const rates = {
    commissionRateOverride: input.commissionRateOverride,
    singleDeliveryPaiseOverride: input.singleDeliveryPaiseOverride,
  };
  const passUnit = perOrder({
    scenario: "pass",
    foodPaise: passMealPricePaise,
    batchSize: input.passBatchSize,
    ...rates,
  });
  const windowUnit = perOrder({
    scenario: "window",
    foodPaise: windowOrderPricePaise,
    batchSize: input.ordersPerWindow,
    ...rates,
  });
  const poolUnit = perOrder({ scenario: "pool", foodPaise: poolOrderPricePaise, ...rates });
  const soloUnit = perOrder({ scenario: "solo", foodPaise: passMealPricePaise, ...rates });

  const passMealsPerMonth = Math.round(input.subscribers * input.mealsPerSubscriber * campuses);
  const windowOrdersPerMonth = Math.round(input.windowsPerDay * input.ordersPerWindow * 30 * campuses);
  const poolOrdersPerMonth = Math.round(input.poolsPerDay * ECONOMICS_CONSTANTS.defaultPoolMembers.value * 30 * campuses);

  const passContributionPaise = passMealsPerMonth * passUnit.contributionPaise;
  const windowContributionPaise = windowOrdersPerMonth * windowUnit.contributionPaise;
  const poolContributionPaise = poolOrdersPerMonth * poolUnit.contributionPaise;
  const totalContributionPaise = passContributionPaise + windowContributionPaise + poolContributionPaise;

  const totalOrders = passMealsPerMonth + windowOrdersPerMonth + poolOrdersPerMonth;
  const soloBaselineContributionPaise = totalOrders * soloUnit.contributionPaise;

  return {
    campuses,
    passMealsPerMonth,
    windowOrdersPerMonth,
    poolOrdersPerMonth,
    passContributionPaise,
    windowContributionPaise,
    poolContributionPaise,
    totalContributionPaise,
    soloBaselineContributionPaise,
    netSwingVsSoloPaise: totalContributionPaise - soloBaselineContributionPaise,
  };
}
