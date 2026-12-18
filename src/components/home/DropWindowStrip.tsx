"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Truck } from "lucide-react";
import type { DropWindow } from "@/contracts/logistics";
import { formatINR } from "@/lib/client/format";
import { Button, Card, EmptyState, Skeleton, Timer } from "@/components/ui";
import { secondsUntil } from "./api";

export interface DropWindowStripProps {
  windows: DropWindow[];
  isLoading: boolean;
  error?: Error;
  onRetry: () => void;
}

/**
 * Home section 4: Next Drop Window strip with cutoff countdown and ₹5 fee CTA.
 */
export function DropWindowStrip({
  windows,
  isLoading,
  error,
  onRetry,
}: DropWindowStripProps) {
  const nextWindow = windows.find((w) => w.status === "open") ?? windows[0];

  return (
    <section data-testid="home-drop-window" className="space-y-2">
      <h2 className="text-[16px] font-extrabold text-ink">Next drop window</h2>

      {isLoading ? (
        <Skeleton variant="rect" className="h-24" />
      ) : error ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Couldn&apos;t load drop windows.</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </Card>
      ) : !nextWindow ? (
        <EmptyState
          title="No open drop windows"
          description="Check back before the 1 PM, 5 PM, or 11 PM cutoffs."
        />
      ) : (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand-text">
                <Truck size={18} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-extrabold text-ink">
                  {nextWindow.label}
                </p>
                <p className="truncate text-[12px] text-muted">
                  {nextWindow.ordersJoined}/{nextWindow.minOrders} joined · {nextWindow.dropPointId}
                </p>
              </div>
            </div>
            <Timer seconds={secondsUntil(nextWindow.cutoffAt)} label="Cutoff" />
          </div>

          <Link href="/windows" className="block">
            <Button
              fullWidth
              size="sm"
              variant="secondary"
              rightIcon={<ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              Order into {nextWindow.label.replace(/\s*window$/i, "")} window,{" "}
              {formatINR(nextWindow.windowFeePaise)} fee
            </Button>
          </Link>
        </Card>
      )}
    </section>
  );
}
