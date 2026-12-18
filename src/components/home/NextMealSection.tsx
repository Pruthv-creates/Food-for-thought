"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, MapPin, RefreshCw, Sparkles } from "lucide-react";
import type { Plan, PlanWeek, Subscription, UserProfile } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";
import { Button, Card, SavingsBadge, Skeleton, cn } from "@/components/ui";
import { formatTimeIST } from "./api";

export interface NextMealSectionProps {
  profile?: UserProfile;
  subscription?: Subscription | null;
  plans?: Plan[];
  planWeek?: PlanWeek;
  isLoading: boolean;
  isRefreshing: boolean;
  error?: Error;
  onRefresh: () => void;
  onRetry: () => void;
}

/**
 * Home section 1: Greeting + Next Pass meal card (or Hostel Pass promo CTA).
 */
export function NextMealSection({
  profile,
  subscription,
  plans,
  planWeek,
  isLoading,
  isRefreshing,
  error,
  onRefresh,
  onRetry,
}: NextMealSectionProps) {
  const firstName = profile?.name.split(" ")[0] ?? "Student";
  const nextMeal = planWeek?.meals.find((m) => m.status === "planned") ?? planWeek?.meals[0];
  const dropPoint =
    planWeek?.batches[0]?.dropPointId ??
    profile?.dropPointId ??
    "Campus drop-point";
  const isSubscribed = subscription?.status === "active" && Boolean(nextMeal);

  const cheapestPlan = plans?.length
    ? [...plans].sort((a, b) => a.pricePerMealPaise - b.pricePerMealPaise)[0]
    : undefined;

  return (
    <section data-testid="home-next-meal" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-ink">
            Hi {firstName}
          </h1>
          <p className="text-[13px] text-muted">
            Ready for your next campus meal?
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh home feed"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong bg-surface text-ink shadow-card hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
        >
          <RefreshCw
            size={18}
            strokeWidth={1.75}
            className={cn(isRefreshing && "motion-safe:animate-spin text-brand")}
            aria-hidden="true"
          />
        </button>
      </div>

      {isLoading ? (
        <Card className="space-y-2.5">
          <Skeleton variant="text" className="w-1/3" />
          <Skeleton variant="text" className="w-2/3" />
          <Skeleton variant="rect" className="h-10" />
        </Card>
      ) : error ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Couldn&apos;t load your meal plan.</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </Card>
      ) : isSubscribed && nextMeal ? (
        <Card variant="tint" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-text">
              <CalendarCheck2 size={13} strokeWidth={2} aria-hidden="true" />
              Next Pass meal · {nextMeal.slot}
            </span>
            <span className="rounded-xl bg-fresh-soft px-2 py-0.5 text-[11px] font-bold capitalize text-fresh-text">
              {nextMeal.status}
            </span>
          </div>

          <div>
            <h2 className="text-[17px] font-extrabold text-ink">
              {nextMeal.dishName ?? "Pick your meal"}
            </h2>
            <p className="text-[13px] font-semibold text-muted">
              {nextMeal.kitchenName ?? "Hostel Pass kitchen"} · {formatTimeIST(nextMeal.slotStartsAt)}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted">
              <MapPin size={14} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
              {dropPoint}
            </span>
            <Link href="/plan">
              <Button size="sm" variant="primary" rightIcon={<ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />}>
                Manage plan
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card variant="tint" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-xl bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-text">
              <Sparkles size={12} strokeWidth={2} aria-hidden="true" />
              Hostel Pass
            </span>
            <SavingsBadge label="Skip credit back" />
          </div>
          <div>
            <h2 className="text-[17px] font-extrabold text-ink">
              {cheapestPlan
                ? `Meals from ${formatINR(cheapestPlan.pricePerMealPaise)}, skip anytime, credit back`
                : "Monthly Hostel Pass, skip anytime, credit back"}
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Batched to your hostel or gate drop-point with zero delivery fee.
            </p>
          </div>
          <Link href="/plan" className="block">
            <Button
              fullWidth
              size="md"
              variant="primary"
              rightIcon={<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />}
            >
              Explore Hostel Pass
            </Button>
          </Link>
        </Card>
      )}
    </section>
  );
}
