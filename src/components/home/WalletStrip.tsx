"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Wallet } from "lucide-react";
import type { WalletSummary } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";
import { Button, Card, Skeleton } from "@/components/ui";

export interface WalletStripProps {
  wallet?: WalletSummary;
  isLoading: boolean;
  error?: Error;
  onRetry: () => void;
}

/**
 * Home section 6: Compact Wallet balance & expiring credit strip.
 */
export function WalletStrip({
  wallet,
  isLoading,
  error,
  onRetry,
}: WalletStripProps) {
  return (
    <section data-testid="home-wallet-strip">
      {isLoading ? (
        <Skeleton variant="rect" className="h-16" />
      ) : error ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Couldn&apos;t load wallet.</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </Card>
      ) : (
        <Link href="/wallet" className="block">
          <Card interactive className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-fresh-soft text-fresh-text">
                <Wallet size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-extrabold text-ink tnum">
                  Wallet · {formatINR(wallet?.balancePaise ?? 0)}
                </p>
                <p className="truncate text-[12px] text-muted tnum">
                  {wallet?.expiringSoon
                    ? `${formatINR(wallet.expiringSoon.amountPaise)} expiring soon`
                    : "Use on Food or Dineout (up to 50%)"}
                </p>
              </div>
            </div>
            <ChevronRight size={18} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
          </Card>
        </Link>
      )}
    </section>
  );
}
