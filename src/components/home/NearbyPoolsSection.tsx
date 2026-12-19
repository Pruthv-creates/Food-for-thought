"use client";

import React from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import type { Pool } from "@/contracts/logistics";
import { formatINR } from "@/lib/client/format";
import {
  AvatarStack,
  Button,
  Card,
  EmptyState,
  SavingsBadge,
  Skeleton,
  Timer,
} from "@/components/ui";
import { secondsUntil } from "./api";

export interface NearbyPoolsSectionProps {
  pools: Pool[];
  isLoading: boolean;
  error?: Error;
  onRetry: () => void;
}

/**
 * Home section 5: Open Hostel Pools near the student's drop-point.
 */
export function NearbyPoolsSection({
  pools,
  isLoading,
  error,
  onRetry,
}: NearbyPoolsSectionProps) {
  return (
    <section data-testid="home-nearby-pools" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[16px] font-extrabold text-ink">
          <Users size={18} strokeWidth={1.75} className="text-blush-text" aria-hidden="true" />
          Pools open near you
        </h2>
        <Link
          href="/pool"
          className="text-[12px] font-bold text-brand-text hover:underline"
        >
          View all
        </Link>
      </div>

      {isLoading ? (
        <Skeleton variant="rect" className="h-24" />
      ) : error ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Couldn&apos;t load nearby pools.</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </Card>
      ) : pools.length === 0 ? (
        <EmptyState
          title="No pools open right now"
          description="Start a 15-minute Hostel Pool to split delivery with friends."
          action={
            <Link href="/pool">
              <Button size="sm" variant="secondary">
                Start a pool
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {pools.slice(0, 3).map((pool) => {
            const members = pool.members.map((m) => ({
              id: m.userId,
              name: m.alias,
            }));

            return (
              <Link key={pool.id} href={`/pool?id=${encodeURIComponent(pool.id)}`} className="block">
                <Card interactive className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-extrabold text-ink">
                        {pool.restaurantName}
                      </h3>
                      <p className="text-[12px] text-muted">
                        {pool.hostelId} · {pool.members.length} joined
                      </p>
                    </div>
                    <Timer seconds={secondsUntil(pool.expiresAt)} />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <AvatarStack members={members} max={4} />
                    <SavingsBadge
                      label={
                        pool.tierDiscountPct > 0
                          ? `${pool.tierDiscountPct}% off · ${formatINR(pool.deliveryFeePerMemberPaise)}/head`
                          : `Split delivery · ${formatINR(pool.deliveryFeePerMemberPaise)}/head`
                      }
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
