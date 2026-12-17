"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MapPin, Wallet } from "lucide-react";
import { UserProfile, WalletSummary } from "@/contracts/engine";
import {
  apiGet,
  ApiError,
  useActivePersona,
  useApi,
} from "@/lib/client/api";
import { formatINR } from "@/lib/client/format";
import { getMockResponse } from "@/lib/client/mocks";
import { ToastProvider } from "@/components/ui";
import { BottomNav } from "./BottomNav";
import { PersonaSwitcher } from "./PersonaSwitcher";

const CAMPUS_NAME = process.env.NEXT_PUBLIC_CAMPUS_NAME ?? "TSEC";

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const persona = useActivePersona();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const { data: profile } = useApi<UserProfile>(
    `me:${persona}`,
    async () => {
      try {
        return await apiGet("/api/me", UserProfile);
      } catch (err) {
        if (
          err instanceof ApiError &&
          err.status === 404 &&
          process.env.NEXT_PUBLIC_USE_MOCKS !== "false"
        ) {
          const fallback = getMockResponse("GET", "/api/me", persona);
          if (fallback) return UserProfile.parse(fallback.data);
        }
        throw err;
      }
    },
    { revalidateOnFocus: true },
  );

  const { data: wallet } = useApi<WalletSummary>(
    `wallet:${persona}`,
    async () => {
      try {
        return await apiGet("/api/wallet", WalletSummary);
      } catch (err) {
        if (
          err instanceof ApiError &&
          err.status === 404 &&
          process.env.NEXT_PUBLIC_USE_MOCKS !== "false"
        ) {
          const fallback = getMockResponse("GET", "/api/wallet", persona);
          if (fallback) return WalletSummary.parse(fallback.data);
        }
        throw err;
      }
    },
    { revalidateOnFocus: true },
  );

  // Redirect first-time un-onboarded student personas to /onboarding
  useEffect(() => {
    if (!profile) return;
    if (pathname.startsWith("/onboarding")) return;
    if (persona === "ops" || persona === "admin") return;

    const skippedKey = `onboarding_skipped:${persona}`;
    let skipped = false;
    try {
      skipped = window.localStorage.getItem(skippedKey) === "true";
    } catch {
      skipped = false;
    }

    if (!profile.onboarded && !skipped) {
      router.replace("/onboarding");
    }
  }, [profile, pathname, persona, router]);

  const isOnboarding = pathname.startsWith("/onboarding");
  const balancePaise = wallet?.balancePaise ?? 0;

  return (
    <div className="min-h-dvh w-full bg-canvas sm:py-3">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-canvas text-ink sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-xl sm:border sm:border-border sm:shadow-sheet overflow-x-clip">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5">
            <Link
              href="/home"
              className="min-w-0 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm"
            >
              <span className="truncate text-[16px] font-extrabold leading-tight tracking-tight text-brand-text">
                Swiggy Campus
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                <MapPin size={12} strokeWidth={2} className="text-brand shrink-0" aria-hidden="true" />
                <span className="truncate">{CAMPUS_NAME}</span>
              </span>
            </Link>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/wallet"
                aria-label={`Wallet balance ${formatINR(balancePaise)}`}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-fresh-soft px-2.5 py-1.5 text-[12px] font-extrabold text-fresh-text tnum transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fresh"
              >
                <Wallet size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                <span>{formatINR(balancePaise)}</span>
              </Link>

              <PersonaSwitcher
                activePersona={persona}
                open={switcherOpen}
                onOpenChange={setSwitcherOpen}
              />
            </div>
          </div>
        </header>

        {/* Page transition */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={pathname}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.15, ease: "easeOut" }}
            className="flex-1 px-4 py-4"
          >
            {children}
          </motion.main>
        </AnimatePresence>

        {!isOnboarding && <BottomNav />}
      </div>
    </div>
  );
}

/**
 * Mobile-first 430px student app shell with top bar, persona switcher,
 * animated page transitions, and 5-tab bottom navigation.
 */
export function StudentShell({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider bottomOffsetClassName="bottom-[calc(4.75rem+env(safe-area-inset-bottom))]">
      <ShellInner>{children}</ShellInner>
    </ToastProvider>
  );
}
