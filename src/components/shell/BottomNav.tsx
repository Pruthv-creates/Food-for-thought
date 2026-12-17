"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarRange, Home, Sparkles, User, Users } from "lucide-react";
import { cn } from "@/components/ui";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/plan", label: "Plan", icon: CalendarRange },
  { href: "/ask", label: "Ask", icon: Sparkles },
  { href: "/pool", label: "Pool", icon: Users },
  { href: "/me", label: "Me", icon: User },
] as const;

/**
 * Sticky 5-tab mobile bottom navigation with framer-motion active indicator.
 */
export function BottomNav() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();

  return (
    <nav
      aria-label="Primary student navigation"
      className="sticky bottom-0 z-30 mt-auto border-t border-border bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5 items-center px-1 py-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            pathname === href || (href !== "/home" && pathname.startsWith(`${href}/`));

          return (
            <li key={href} className="flex justify-center">
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-bold transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  isActive ? "text-brand-text" : "text-muted hover:text-ink",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : "student-nav-pill"}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-x-2 top-1 bottom-1 rounded-md bg-brand-soft -z-10"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.1 : 1.75}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
