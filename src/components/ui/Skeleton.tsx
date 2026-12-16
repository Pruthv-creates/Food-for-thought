import React from "react";
import { cn } from "./cn";

export type SkeletonVariant = "text" | "rect" | "circle" | "card";

export interface SkeletonProps {
  variant?: SkeletonVariant;
  className?: string;
}

const variantClasses: Record<SkeletonVariant, string> = {
  text: "h-4 w-full rounded-sm",
  rect: "h-12 w-full rounded-md",
  circle: "h-11 w-11 rounded-full",
  card: "h-36 w-full rounded-lg",
};

/**
 * Loading placeholder block using semantic border/surface tokens.
 */
export function Skeleton({ variant = "text", className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse bg-border/80",
        variantClasses[variant],
        className,
      )}
    />
  );
}

