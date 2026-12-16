import React from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "./cn";

export interface EmptyStateProps {
  illustration?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Friendly empty/error state with illustration slot, title, copy, and action slot.
 */
export function EmptyState({
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-soft text-brand">
        {illustration ?? (
          <UtensilsCrossed size={24} strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>
      <h3 className="text-[17px] font-extrabold text-ink">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

