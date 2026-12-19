"use client";

import React from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  Coffee,
  Dumbbell,
  Flame,
  MapPin,
  Salad,
  Soup,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { Chip, PriceTag, cn } from "@/components/ui";
import type { SwipeCardItem, SwipeDirection } from "./types";

export interface SwipeCardProps {
  item: SwipeCardItem;
  isTop: boolean;
  stackOffset?: number;
  onSwipe: (direction: SwipeDirection) => void;
}

const GRADIENT_PALETTES = [
  "from-brand/25 via-brand-soft to-surface",
  "from-fresh/25 via-fresh-soft to-surface",
  "from-blush/25 via-blush-soft to-surface",
] as const;

function pickGradient(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) {
    sum += id.charCodeAt(i);
  }
  return GRADIENT_PALETTES[sum % GRADIENT_PALETTES.length];
}

function CuisineIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("salad") || lower.includes("bowl")) {
    return <Salad size={44} strokeWidth={1.5} aria-hidden="true" />;
  }
  if (lower.includes("chai") || lower.includes("coffee")) {
    return <Coffee size={44} strokeWidth={1.5} aria-hidden="true" />;
  }
  if (lower.includes("dal") || lower.includes("soup") || lower.includes("khichdi")) {
    return <Soup size={44} strokeWidth={1.5} aria-hidden="true" />;
  }
  if (lower.includes("tandoor") || lower.includes("tikka") || lower.includes("biryani")) {
    return <Flame size={44} strokeWidth={1.5} aria-hidden="true" />;
  }
  return <UtensilsCrossed size={44} strokeWidth={1.5} aria-hidden="true" />;
}

/**
 * Interactive swipeable dish card with stylised gradient, cuisine icon,
 * nutrition/price details, and ADD / SKIP / SAVE drag overlays.
 */
export function SwipeCard({
  item,
  isTop,
  stackOffset = 0,
  onSwipe,
}: SwipeCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const rotate = useTransform(x, [-200, 200], [-12, 12]);
  const addOpacity = useTransform(x, [35, 115], [0, 1]);
  const skipOpacity = useTransform(x, [-115, -35], [1, 0]);
  const saveOpacity = useTransform(y, [-110, -35], [1, 0]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    // Require clear horizontal or upward intent so vertical scrolling doesn't trigger
    const absX = Math.abs(info.offset.x);
    const absY = Math.abs(info.offset.y);

    if (absX >= absY && (info.offset.x > 90 || info.velocity.x > 450)) {
      onSwipe("right");
      return;
    }
    if (absX >= absY && (info.offset.x < -90 || info.velocity.x < -450)) {
      onSwipe("left");
      return;
    }
    if (info.offset.y < -85 || info.velocity.y < -450) {
      onSwipe("up");
    }
  };

  const primaryDiet = item.dietTags.find((d) => d !== "other");
  const hasNutrition = item.proteinG !== null || item.kcal !== null;

  return (
    <motion.div
      data-testid={isTop ? "swipe-top-card" : "swipe-back-card"}
      style={
        isTop && !prefersReducedMotion
          ? { x, y, rotate, touchAction: "none" }
          : {
              scale: 1 - stackOffset * 0.04,
              y: stackOffset * 10,
            }
      }
      drag={isTop && !prefersReducedMotion ? true : false}
      dragSnapToOrigin
      dragElastic={0.45}
      onDragEnd={isTop && !prefersReducedMotion ? handleDragEnd : undefined}
      exit={
        prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, scale: 0.94, transition: { duration: 0.14 } }
      }
      className={cn(
        "absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-surface shadow-sheet select-none",
        isTop ? "z-20 cursor-grab active:cursor-grabbing" : "z-10 pointer-events-none opacity-85",
      )}
    >
      {/* Drag overlay stamps */}
      {isTop && !prefersReducedMotion && (
        <>
          <motion.span
            style={{ opacity: addOpacity }}
            className="pointer-events-none absolute left-4 top-4 z-30 rounded-md border-2 border-fresh bg-fresh-soft px-3 py-1 text-[16px] font-extrabold tracking-wider text-fresh-text"
          >
            ADD
          </motion.span>
          <motion.span
            style={{ opacity: skipOpacity }}
            className="pointer-events-none absolute right-4 top-4 z-30 rounded-md border-2 border-danger bg-danger-soft px-3 py-1 text-[16px] font-extrabold tracking-wider text-danger"
          >
            SKIP
          </motion.span>
          <motion.span
            style={{ opacity: saveOpacity }}
            className="pointer-events-none absolute inset-x-0 top-14 z-30 mx-auto w-fit rounded-md border-2 border-blush bg-blush-soft px-3 py-1 text-[16px] font-extrabold tracking-wider text-blush-text"
          >
            SAVE
          </motion.span>
        </>
      )}

      {/* Top colour block with gradient + cuisine icon */}
      <div
        className={cn(
          "relative flex h-44 flex-col justify-between bg-gradient-to-br p-4",
          pickGradient(item.id),
        )}
      >
        <div className="flex items-center justify-between gap-2">
          {primaryDiet ? (
            <Chip
              diet={primaryDiet}
              selected={false}
              className="min-h-[30px] px-2.5 py-0.5 text-[11px] pointer-events-none"
              tabIndex={-1}
            >
              {primaryDiet === "nonveg" ? "Non-veg" : primaryDiet.charAt(0).toUpperCase() + primaryDiet.slice(1)}
            </Chip>
          ) : (
            <span />
          )}

          {item.gramsPer10Rupees !== null && (
            <span className="rounded-xl bg-fresh-soft px-2.5 py-1 text-[12px] font-extrabold text-fresh-text tnum">
              {item.gramsPer10Rupees.toFixed(1)}g / ₹10
            </span>
          )}
        </div>

        <div className="flex items-center justify-center text-brand-text/80">
          <CuisineIcon name={item.name} />
        </div>

        <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-muted tnum">
          <span className="inline-flex items-center gap-1">
            <Star size={14} strokeWidth={2} className="text-brand" aria-hidden="true" />
            {item.rating !== null ? item.rating.toFixed(1) : "Campus pick"}
          </span>
          {item.distanceKm !== null && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />
              {item.distanceKm.toFixed(1)} km
            </span>
          )}
        </div>
      </div>

      {/* Details body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <h2 className="text-[20px] font-extrabold leading-snug text-ink">
            {item.name}
          </h2>
          <p className="mt-0.5 text-[14px] font-semibold text-muted">
            {item.restaurantName}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <PriceTag
            finalPaise={item.pricePaise}
            mrpPaise={item.originalPricePaise ?? undefined}
            size="lg"
          />

          <div className="flex items-center gap-1.5 text-[12px] font-bold tnum">
            {hasNutrition ? (
              <>
                {item.proteinG !== null && (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-fresh-soft px-2.5 py-1 text-fresh-text">
                    <Dumbbell size={13} strokeWidth={2} aria-hidden="true" />
                    {item.proteinG}g protein
                  </span>
                )}
                {item.kcal !== null && (
                  <span className="rounded-xl bg-canvas px-2.5 py-1 text-muted border border-border">
                    {item.kcal} kcal
                  </span>
                )}
              </>
            ) : (
              <span className="rounded-xl bg-canvas px-2.5 py-1 text-muted border border-border">
                Not rated
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
