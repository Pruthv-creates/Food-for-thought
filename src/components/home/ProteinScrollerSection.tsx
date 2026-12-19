"use client";

import React from "react";
import Link from "next/link";
import { Dumbbell } from "lucide-react";
import type { RankedDish } from "@/contracts/engine";
import { Button, Card, Chip, EmptyState, PriceTag, Skeleton } from "@/components/ui";

export interface ProteinScrollerSectionProps {
  dishes: RankedDish[];
  isLoading: boolean;
  error?: Error;
  onRetry: () => void;
}

/**
 * Home section 3: Horizontal scroller of top 8 protein-per-₹ dishes.
 */
export function ProteinScrollerSection({
  dishes,
  isLoading,
  error,
  onRetry,
}: ProteinScrollerSectionProps) {
  const top8 = dishes.slice(0, 8);

  return (
    <section data-testid="home-protein-scroller" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[16px] font-extrabold text-ink">
          <Dumbbell size={18} strokeWidth={1.75} className="text-fresh-text" aria-hidden="true" />
          Best protein for your money
        </h2>
        <Link
          href="/protein"
          className="text-[12px] font-bold text-brand-text hover:underline"
        >
          See all
        </Link>
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="card" className="h-36 w-52 shrink-0" />
          ))}
        </div>
      ) : error ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Couldn&apos;t load protein rankings.</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </Card>
      ) : top8.length === 0 ? (
        <EmptyState
          title="No protein matches"
          description="Try widening your diet or price filter."
        />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {top8.map((dish) => {
            const primaryDiet = dish.dietTags.find((d) => d !== "other");
            return (
              <Card
                key={dish.id}
                padding="sm"
                className="flex w-52 shrink-0 flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="rounded-xl bg-fresh-soft px-2 py-0.5 text-[11px] font-extrabold text-fresh-text tnum">
                      {dish.gramsPer10Rupees.toFixed(1)}g / ₹10
                    </span>
                    <span className="text-[11px] font-bold text-muted tnum">
                      {dish.proteinG}g protein
                    </span>
                  </div>
                  <h3 className="line-clamp-2 text-[14px] font-extrabold leading-snug text-ink">
                    {dish.name}
                  </h3>
                  <p className="truncate text-[12px] text-muted">
                    {dish.restaurantName}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <PriceTag
                    finalPaise={dish.finalPricePaise}
                    mrpPaise={dish.originalPricePaise ?? undefined}
                    size="sm"
                    showSavings={false}
                  />
                  {primaryDiet && (
                    <Chip
                      diet={primaryDiet}
                      selected={false}
                      className="min-h-[28px] px-2 py-0.5 text-[11px] pointer-events-none"
                      tabIndex={-1}
                    >
                      {primaryDiet}
                    </Chip>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
