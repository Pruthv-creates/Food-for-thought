"use client";

import React from "react";
import { CalendarClock, Check } from "lucide-react";
import { Card, cn } from "@/components/ui";
import type { PlanSlotEntry } from "./types";

export interface PlanMiniCalendarProps {
  slots: PlanSlotEntry[];
  picksOpen: boolean;
}

function shortDay(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(`${isoDate}T12:00:00+05:30`));
  } catch {
    return isoDate.slice(5);
  }
}

/**
 * Compact 7-day × 2-slot mini calendar showing filled Pass slots and Wed 8 PM deadline banner.
 */
export function PlanMiniCalendar({ slots, picksOpen }: PlanMiniCalendarProps) {
  // Group slots by date (up to 7 days)
  const daysMap = new Map<string, { lunch?: PlanSlotEntry; dinner?: PlanSlotEntry }>();
  for (const slot of slots) {
    const entry = daysMap.get(slot.date) ?? {};
    if (slot.slot === "lunch") entry.lunch = slot;
    else entry.dinner = slot;
    daysMap.set(slot.date, entry);
  }
  const days = Array.from(daysMap.entries()).slice(0, 7);
  const filledCount = slots.filter((s) => s.filled).length;

  return (
    <Card padding="sm" className="space-y-2.5" data-testid="swipe-mini-calendar">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-ink">
          <CalendarClock size={14} strokeWidth={2} className="text-brand-text" aria-hidden="true" />
          Picks close Wed 8 PM
        </span>
        <span
          className={cn(
            "rounded-xl px-2 py-0.5 text-[11px] font-bold tnum",
            picksOpen
              ? "bg-fresh-soft text-fresh-text"
              : "bg-danger-soft text-danger",
          )}
        >
          {picksOpen ? `${filledCount}/${slots.length || 14} filled` : "Cutoff closed"}
        </span>
      </div>

      {days.length > 0 && (
        <div className="grid grid-cols-7 gap-1">
          {days.map(([date, pair]) => (
            <div
              key={date}
              className="flex flex-col items-center gap-1 rounded-sm bg-canvas p-1 border border-border"
            >
              <span className="text-[10px] font-bold text-muted">
                {shortDay(date)}
              </span>
              {(["lunch", "dinner"] as const).map((slotName) => {
                const entry = pair[slotName];
                const isFilled = Boolean(entry?.filled);
                return (
                  <span
                    key={slotName}
                    title={
                      entry?.dishName
                        ? `${slotName}: ${entry.dishName}`
                        : `${slotName}: open`
                    }
                    className={cn(
                      "flex h-4 w-full items-center justify-center rounded-[4px] text-[9px] font-extrabold",
                      isFilled
                        ? "bg-fresh text-on-fresh"
                        : "border border-dashed border-border-strong bg-surface text-muted",
                    )}
                  >
                    {isFilled ? (
                      <Check size={10} strokeWidth={3} aria-hidden="true" />
                    ) : (
                      slotName[0].toUpperCase()
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
