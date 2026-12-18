"use client";

import React, { useState } from "react";
import { z } from "zod";
import {
  Plan,
  PlanWeek,
  RankedResponse,
  Subscription,
} from "@/contracts/engine";
import { DropWindow, Pool } from "@/contracts/logistics";
import { apiGet, useApi } from "@/lib/client/api";
import { useProfile, useWallet } from "@/lib/client/hooks";
import { DropWindowStrip } from "./DropWindowStrip";
import { NearbyPoolsSection } from "./NearbyPoolsSection";
import { NextMealSection } from "./NextMealSection";
import { ProteinScrollerSection } from "./ProteinScrollerSection";
import { QuickActionsRow } from "./QuickActionsRow";
import { WalletStrip } from "./WalletStrip";

const SubscriptionMeResponse = z.object({
  subscription: Subscription.nullable(),
  plan: Plan.nullable(),
});
const PlanList = z.array(Plan);
const DropWindowList = z.array(DropWindow);
const NearbyPoolsResponse = z.object({
  pools: z.array(Pool),
});

/**
 * Hero `/home` screen assembling all 6 personalized sections with real API integration,
 * independent loading/empty/error states, and a refresh button.
 */
export function HomeScreen() {
  const [refreshing, setRefreshing] = useState(false);

  const profileQuery = useProfile();
  const walletQuery = useWallet();

  const subQuery = useApi("home:sub", () =>
    apiGet("/api/subscriptions/me", SubscriptionMeResponse),
  );

  const plansQuery = useApi("home:plans", () =>
    apiGet("/api/plans", PlanList),
  );

  const subscription = subQuery.data?.subscription ?? null;
  const planWeekQuery = useApi(
    "home:plan-week",
    () => apiGet("/api/plan-week", PlanWeek),
    { enabled: subscription?.status === "active" },
  );

  const dietParam = profileQuery.data?.diet ?? "veg";
  const rankedQuery = useApi(`home:ranked:${dietParam}`, () =>
    apiGet(
      `/api/dishes/ranked?diet=${encodeURIComponent(dietParam)}&meal=true`,
      RankedResponse,
    ),
  );

  const windowsQuery = useApi("home:windows", () =>
    apiGet("/api/windows", DropWindowList),
  );

  const poolsQuery = useApi("home:pools", () =>
    apiGet("/api/pools/nearby", NearbyPoolsResponse),
  );

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        profileQuery.refresh(),
        subQuery.refresh(),
        plansQuery.refresh(),
        planWeekQuery.refresh(),
        rankedQuery.refresh(),
        windowsQuery.refresh(),
        poolsQuery.refresh(),
        walletQuery.refresh(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6 pb-2">
      <NextMealSection
        profile={profileQuery.data}
        subscription={subscription}
        plans={plansQuery.data}
        planWeek={planWeekQuery.data}
        isLoading={
          profileQuery.isLoading ||
          subQuery.isLoading ||
          (subscription?.status === "active" && planWeekQuery.isLoading)
        }
        isRefreshing={refreshing}
        error={subQuery.error ?? planWeekQuery.error}
        onRefresh={() => void handleRefreshAll()}
        onRetry={() => {
          void subQuery.refresh();
          void plansQuery.refresh();
          void planWeekQuery.refresh();
        }}
      />

      <QuickActionsRow />

      <ProteinScrollerSection
        dishes={rankedQuery.data?.items ?? []}
        isLoading={rankedQuery.isLoading}
        error={rankedQuery.error}
        onRetry={() => void rankedQuery.refresh()}
      />

      <DropWindowStrip
        windows={windowsQuery.data ?? []}
        isLoading={windowsQuery.isLoading}
        error={windowsQuery.error}
        onRetry={() => void windowsQuery.refresh()}
      />

      <NearbyPoolsSection
        pools={poolsQuery.data?.pools ?? []}
        isLoading={poolsQuery.isLoading}
        error={poolsQuery.error}
        onRetry={() => void poolsQuery.refresh()}
      />

      <WalletStrip
        wallet={walletQuery.data}
        isLoading={walletQuery.isLoading}
        error={walletQuery.error}
        onRetry={() => void walletQuery.refresh()}
      />
    </div>
  );
}
