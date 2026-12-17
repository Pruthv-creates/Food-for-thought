"use client";

import React, { forwardRef } from "react";
import { cn } from "./cn";

export type DietVariant = "veg" | "nonveg" | "jain" | "egg" | "vegan";

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: React.ReactNode;
  diet?: DietVariant;
}

/** The coloured square that marks a dish's diet. Put the diet in words next to it. */
export function DietMark({ diet }: { diet: DietVariant }) {
  if (diet === "veg") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-diet-veg bg-surface shrink-0"
      >
        <span className="h-2 w-2 rounded-full bg-diet-veg" />
      </span>
    );
  }
  if (diet === "nonveg") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-diet-nonveg bg-surface shrink-0"
      >
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 fill-diet-nonveg">
          <polygon points="5,1.5 9,8.5 1,8.5" />
        </svg>
      </span>
    );
  }
  if (diet === "egg") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-diet-egg bg-surface shrink-0"
      >
        <span className="h-2 w-2 rounded-full bg-diet-egg" />
      </span>
    );
  }
  if (diet === "jain") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-diet-jain bg-surface shrink-0"
      >
        <span className="h-2 w-2 rotate-45 bg-diet-jain" />
      </span>
    );
  }
  // vegan
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-diet-vegan bg-surface text-[9px] font-extrabold leading-none text-diet-vegan shrink-0"
    >
      V
    </span>
  );
}

/**
 * Selectable filter or diet tag chip with 44px touch target and diet indicator badges.
 */
export const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  {
    selected = false,
    icon,
    diet,
    className,
    children,
    type = "button",
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors duration-150 select-none cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "disabled:opacity-50 disabled:pointer-events-none",
        selected
          ? "bg-brand-soft text-brand-text border border-brand"
          : "bg-surface text-ink border border-border-strong hover:border-brand/60",
        className,
      )}
      {...props}
    >
      {diet && <DietMark diet={diet} />}
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
});

