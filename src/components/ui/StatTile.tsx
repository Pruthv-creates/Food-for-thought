import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "./cn";

export interface StatTileProps {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  caption?: string;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Compact metric tile for unit economics, ops dashboard, and Wrapped stats.
 */
export function StatTile({
  label,
  value,
  delta,
  deltaTone = "positive",
  caption,
  icon,
  className,
}: StatTileProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface p-4 shadow-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        {icon && <span className="text-brand">{icon}</span>}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="whitespace-nowrap text-[24px] font-extrabold leading-none tracking-tight text-ink tnum">
          {value}
        </span>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-sm px-1.5 py-0.5 text-[12px] font-bold tnum",
              deltaTone === "positive" && "bg-fresh-soft text-fresh-text",
              deltaTone === "negative" && "bg-danger-soft text-danger",
              deltaTone === "neutral" && "bg-brand-soft text-brand-text",
            )}
          >
            {deltaTone === "positive" && (
              <TrendingUp size={13} strokeWidth={2} aria-hidden="true" />
            )}
            {deltaTone === "negative" && (
              <TrendingDown size={13} strokeWidth={2} aria-hidden="true" />
            )}
            {delta}
          </span>
        )}
      </div>

      {caption && (
        <p className="mt-1.5 text-[12px] text-muted">{caption}</p>
      )}
    </div>
  );
}

