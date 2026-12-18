"use client";

import React from "react";
import Link from "next/link";
import { Camera, Flame, Sparkles, Users } from "lucide-react";

const QUICK_ACTIONS = [
  {
    href: "/swipe",
    label: "Swipe to plan",
    icon: Flame,
    tone: "bg-brand-soft text-brand-text",
  },
  {
    href: "/ask",
    label: "Ask Campus AI",
    icon: Sparkles,
    tone: "bg-fresh-soft text-fresh-text",
  },
  {
    href: "/reel",
    label: "Reel to order",
    icon: Camera,
    tone: "bg-blush-soft text-blush-text",
  },
  {
    href: "/pool",
    label: "Hostel Pool",
    icon: Users,
    tone: "bg-brand-soft text-brand-text",
  },
] as const;

/**
 * Home section 2: Four round quick-action shortcuts.
 */
export function QuickActionsRow() {
  return (
    <section data-testid="home-quick-actions" aria-label="Quick actions">
      <div className="grid grid-cols-4 gap-2">
        {QUICK_ACTIONS.map(({ href, label, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-1.5 rounded-lg p-1.5 text-center transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-full shadow-card ${tone}`}
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-bold leading-tight text-ink">
              {label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
