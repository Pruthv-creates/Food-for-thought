import React from "react";
import { formatINR } from "@/lib/client/format";
import { cn } from "./cn";

export type PriceTagSize = "sm" | "md" | "lg";

export interface PriceTagProps {
  /** Final payable price in integer paise. */
  finalPaise: number;
  /** Optional struck-through MRP in integer paise. */
  mrpPaise?: number;
  /** Optional explicit savings in paise (defaults to mrpPaise - finalPaise). */
  savingsPaise?: number;
  size?: PriceTagSize;
  showSavings?: boolean;
  className?: string;
}

const finalSizeClasses: Record<PriceTagSize, string> = {
  sm: "text-[14px] font-bold",
  md: "text-[16px] font-extrabold",
  lg: "text-[22px] font-extrabold",
};

/**
 * Displays tabular INR pricing with optional struck-through MRP and savings callout.
 */
export function PriceTag({
  finalPaise,
  mrpPaise,
  savingsPaise,
  size = "md",
  showSavings = true,
  className,
}: PriceTagProps) {
  const computedSavings =
    savingsPaise ?? (mrpPaise && mrpPaise > finalPaise ? mrpPaise - finalPaise : 0);

  return (
    <div className={cn("inline-flex flex-wrap items-baseline gap-1.5 tnum", className)}>
      <span className={cn("text-ink", finalSizeClasses[size])}>
        {formatINR(finalPaise)}
      </span>
      {mrpPaise !== undefined && mrpPaise > finalPaise && (
        <span className="text-[13px] text-muted line-through">
          {formatINR(mrpPaise)}
        </span>
      )}
      {showSavings && computedSavings > 0 && (
        <span className="text-[12px] font-semibold text-fresh-text">
          Save {formatINR(computedSavings)}
        </span>
      )}
    </div>
  );
}

