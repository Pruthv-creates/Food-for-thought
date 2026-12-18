import { tiers as logisticsPoolTiers } from "@/lib/logistics/pools";

/**
 * Single source of truth for Swiggy Campus unit economics constants (PRD §9, P4.5).
 * Every monetary constant is integer paise. Pool tier values are imported from Shreyas's logistics module.
 */

export interface ConstantMeta {
  value: number;
  source: string;
}

const tier1 = logisticsPoolTiers.find(([threshold]) => threshold === 50000) ?? [50000, 5];
const tier2 = logisticsPoolTiers.find(([threshold]) => threshold === 100000) ?? [100000, 10];

export const ECONOMICS_CONSTANTS = {
  commissionRate: {
    value: 0.2,
    source: "assumption: 20% marketplace restaurant commission",
  },
  platformFeeExGstPaise: {
    value: 1490,
    source: "Swiggy standard platform fee ₹14.90 ex-GST",
  },
  platformFeeInclGstPaise: {
    value: 1758,
    source: "Swiggy platform fee ₹14.90 + 18% GST",
  },
  singleDeliveryCostPaise: {
    value: 3800,
    source: "assumption: ₹38 single-order campus rider payout",
  },
  batchRunCostPaise: {
    value: 7600, // 2 × singleDeliveryCostPaise
    source: "PRD §9: batch run cost = 2 × single delivery",
  },
  paymentCostRate: {
    value: 0.02,
    source: "assumption: 2% blended UPI/card gateway fee",
  },
  passFeePaise: {
    value: 9900,
    source: "PRD §9: Hostel Pass monthly subscription fee ₹99",
  },
  passMealsPerMonthAssumption: {
    value: 40,
    source: "assumption: 20 weekdays × 2 meals/day active Pass usage",
  },
  defaultPassBatchSize: {
    value: 12,
    source: "PRD §5.3: 12 bags per Hostel Pass rider run",
  },
  windowFeePaise: {
    value: 500,
    source: "PRD §9: ₹5 Drop Window fee replacing platform fee",
  },
  defaultWindowBatchSize: {
    value: 15,
    source: "PRD T21: 15-order Drop Window benchmark",
  },
  defaultPoolMembers: {
    value: 6,
    source: "PRD §4 F21: 6-member Hostel Pool benchmark",
  },
  poolTier1ThresholdPaise: {
    value: tier1[0],
    source: "src/lib/logistics/pools (PRD §9: Hostel Pool tier 1)",
  },
  poolTier1DiscountRate: {
    value: tier1[1] / 100,
    source: "src/lib/logistics/pools (PRD §9: 5% tier discount)",
  },
  poolTier2ThresholdPaise: {
    value: tier2[0],
    source: "src/lib/logistics/pools (PRD §9: Hostel Pool tier 2)",
  },
  poolTier2DiscountRate: {
    value: tier2[1] / 100,
    source: "src/lib/logistics/pools (PRD §9: 10% tier discount)",
  },
  poolSwiggyFundingShare: {
    value: 0.5,
    source: "assumption: 50/50 Swiggy-restaurant split on pool tier discount",
  },
} as const;
