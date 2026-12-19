"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Dumbbell, Sparkles } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import { BottomSheet, Button, Card, PriceTag } from "@/components/ui";
import type { PlanSlotEntry, SwipeCardItem, SwipeMode } from "./types";

export interface SwipeSummarySheetProps {
  open: boolean;
  onClose: () => void;
  mode: SwipeMode;
  planSlots: PlanSlotEntry[];
  cartItems: { itemId: string; restaurantId: string; item: SwipeCardItem }[];
  deck: SwipeCardItem[];
}

/**
 * Summary BottomSheet shown after 10 swiped cards with meal breakdown,
 * total price, and protein total.
 */
export function SwipeSummarySheet({
  open,
  onClose,
  mode,
  planSlots,
  cartItems,
  deck,
}: SwipeSummarySheetProps) {
  const pickedSlots = planSlots.filter((s) => s.dishId !== null);
  const itemsForSummary =
    mode === "plan"
      ? pickedSlots.map((s) => ({
          key: s.id,
          label: `${s.date} · ${s.slot}`,
          name: s.dishName ?? "Planned meal",
          pricePaise: s.pricePaise,
          proteinG: s.proteinG ?? 0,
        }))
      : cartItems.map((c, idx) => ({
          key: `${c.itemId}-${idx}`,
          label: c.item.restaurantName,
          name: c.item.name,
          pricePaise: c.item.pricePaise,
          proteinG: c.item.proteinG ?? 0,
        }));

  const totalPaise = itemsForSummary.reduce((sum, i) => sum + i.pricePaise, 0);
  const totalProtein = itemsForSummary.reduce((sum, i) => sum + i.proteinG, 0);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={mode === "plan" ? "Weekly plan summary" : "Swipe cart summary"}
      description={`${itemsForSummary.length} meals picked so far`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <Card padding="sm" className="space-y-0.5">
            <span className="text-[12px] font-semibold text-muted">Total</span>
            <PriceTag finalPaise={totalPaise} size="md" showSavings={false} />
          </Card>
          <Card padding="sm" className="space-y-0.5">
            <span className="text-[12px] font-semibold text-muted">Total protein</span>
            <p className="flex items-center gap-1 text-[16px] font-extrabold text-fresh-text tnum">
              <Dumbbell size={16} strokeWidth={2} aria-hidden="true" />
              {totalProtein}g
            </p>
          </Card>
        </div>

        {itemsForSummary.length === 0 ? (
          <p className="text-[13px] text-muted">
            No meals picked yet — swipe right on a dish to add it, or check our top picks.
          </p>
        ) : (
          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {itemsForSummary.map((entry) => (
              <li
                key={entry.key}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-ink">
                    {entry.name}
                  </p>
                  <p className="text-[11px] font-semibold text-muted">
                    {entry.label}
                  </p>
                </div>
                <span className="text-[13px] font-extrabold text-ink tnum shrink-0">
                  {formatINR(entry.pricePaise)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={onClose}>
            Keep swiping ({Math.max(0, deck.length)} in deck)
          </Button>
          <Link href={mode === "plan" ? "/plan" : "/checkout"} className="w-full">
            <Button
              variant="primary"
              fullWidth
              rightIcon={<ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {mode === "plan" ? "View plan" : "Checkout"}
            </Button>
          </Link>
        </div>
      </div>
    </BottomSheet>
  );
}

/**
 * Fallback "Top 5 picks" card shown after 20 cards without a right swipe.
 */
export function TopFivePicksView({
  dishes,
  onPick,
  onKeepSwiping,
}: {
  dishes: SwipeCardItem[];
  onPick: (item: SwipeCardItem) => void;
  onKeepSwiping: () => void;
}) {
  const top5 = dishes.slice(0, 5);

  return (
    <Card className="space-y-3.5" data-testid="swipe-top-five">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-xl bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-text">
            <Sparkles size={12} strokeWidth={2} aria-hidden="true" />
            Top 5 picks for you
          </span>
          <h2 className="mt-1 text-[17px] font-extrabold text-ink">
            Skip the deck — pick a crowd favourite
          </h2>
        </div>
      </div>

      <div className="space-y-2">
        {top5.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-md border border-border bg-canvas p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-[14px] font-extrabold text-ink">
                {item.name}
              </p>
              <p className="truncate text-[12px] text-muted tnum">
                {item.restaurantName} · {formatINR(item.pricePaise)}
                {item.proteinG !== null ? ` · ${item.proteinG}g protein` : ""}
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => onPick(item)}>
              Add
            </Button>
          </div>
        ))}
      </div>

      <Button variant="ghost" fullWidth onClick={onKeepSwiping}>
        Back to swipe deck
      </Button>
    </Card>
  );
}
