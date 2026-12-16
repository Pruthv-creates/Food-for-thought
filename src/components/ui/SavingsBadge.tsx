import React from "react";
import { Sparkles } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import { cn } from "./cn";

export interface SavingsBadgeProps {
  /** Savings amount in integer paise. */
  amountPaise?: number;
  /** Custom label override (e.g. "100% credit back"). */
  label?: string;
  className?: string;
}

/**
 * Green pill highlighting student savings in integer paise.
 */
export function SavingsBadge({
  amountPaise,
  label,
  className,
}: SavingsBadgeProps) {
  const text =
    label ?? (amountPaise !== undefined ? `You save ${formatINR(amountPaise)}` : "Student deal");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl bg-fresh-soft px-2.5 py-1 text-[12px] font-semibold text-fresh-text tnum",
        className,
      )}
    >
      <Sparkles size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
      <span>{text}</span>
    </span>
  );
}

