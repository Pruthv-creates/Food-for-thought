"use client";

import React, { useRef } from "react";
import { cn } from "./cn";

export interface TabOption {
  id: string;
  label: string;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabOption[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}

/**
 * Keyboard-accessible underline tabs with optional count badges.
 */
export function Tabs({ tabs, value, onChange, className }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const enabled = tabs.filter((t) => !t.disabled);
    if (enabled.length === 0) return;
    const currentEnabledIdx = enabled.findIndex((t) => t.id === tabs[index].id);
    const dir = event.key === "ArrowRight" ? 1 : -1;
    const next = enabled[(currentEnabledIdx + dir + enabled.length) % enabled.length];
    onChange(next.id);
    const btn = listRef.current?.querySelector<HTMLButtonElement>(
      `[data-tab-id="${next.id}"]`,
    );
    btn?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      className={cn(
        "flex items-center gap-1 border-b border-border overflow-x-auto",
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-tab-id={tab.id}
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "relative inline-flex min-h-[44px] shrink-0 items-center gap-1.5 px-3.5 py-2 text-[14px] font-semibold transition-colors cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset rounded-t-sm",
              "disabled:opacity-40 disabled:pointer-events-none",
              isActive ? "text-brand-text" : "text-muted hover:text-ink",
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  "rounded-xl px-1.5 py-0.5 text-[11px] font-bold tnum",
                  isActive
                    ? "bg-brand-soft text-brand-text"
                    : "bg-border/70 text-muted",
                )}
              >
                {tab.badge}
              </span>
            )}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

