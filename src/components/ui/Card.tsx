import React, { forwardRef } from "react";
import { cn } from "./cn";

export type CardVariant = "default" | "elevated" | "outlined" | "tint";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
}

const variantClasses: Record<CardVariant, string> = {
  default: "bg-surface border border-border shadow-card",
  elevated: "bg-surface-elevated border border-border shadow-sheet",
  outlined: "bg-surface border border-border-strong",
  tint: "bg-brand-soft/60 border border-brand/20",
};

const paddingClasses: Record<CardPadding, string> = {
  none: "p-0",
  sm: "p-3",
  md: "p-4",
  lg: "p-5",
};

/**
 * Rounded surface container for dishes, plans, pools, and ops tiles.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  {
    variant = "default",
    padding = "md",
    interactive = false,
    className,
    children,
    ...props
  },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "rounded-lg text-ink transition-[transform,box-shadow,border-color] duration-150",
        variantClasses[variant],
        paddingClasses[padding],
        interactive &&
          "cursor-pointer hover:border-brand/50 active:scale-[0.99]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
});

