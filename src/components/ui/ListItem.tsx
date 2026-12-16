"use client";

import React, { forwardRef } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "./cn";

export interface ListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  interactive?: boolean;
  showChevron?: boolean;
  divider?: boolean;
}

/**
 * Accessible list row with leading icon/avatar, title/subtitle, and trailing slot.
 */
export const ListItem = forwardRef<HTMLDivElement, ListItemProps>(function ListItem(
  {
    leading,
    title,
    subtitle,
    trailing,
    interactive = false,
    showChevron = false,
    divider = false,
    onClick,
    className,
    ...props
  },
  ref,
) {
  const isClickable = Boolean(interactive || onClick);

  return (
    <div
      ref={ref}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (isClickable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
        }
      }}
      className={cn(
        "flex min-h-[56px] items-center gap-3 px-4 py-3 text-left",
        divider && "border-b border-border",
        isClickable &&
          "cursor-pointer rounded-md hover:bg-brand-soft/50 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        className,
      )}
      {...props}
    >
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-ink">{title}</p>
        {subtitle && (
          <p className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</p>
        )}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
      {showChevron && (
        <ChevronRight
          size={20}
          strokeWidth={1.75}
          className="shrink-0 text-muted"
          aria-hidden="true"
        />
      )}
    </div>
  );
});

