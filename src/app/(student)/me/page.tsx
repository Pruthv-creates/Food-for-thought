"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  BadgeCheck,
  Dumbbell,
  Info,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { UserProfile, WalletSummary } from "@/contracts/engine";
import {
  apiGet,
  ApiError,
  useActivePersona,
  useApi,
} from "@/lib/client/api";
import { formatINR } from "@/lib/client/format";
import { getMockResponse } from "@/lib/client/mocks";
import {
  Button,
  Card,
  Chip,
  ListItem,
  Skeleton,
} from "@/components/ui";
import {
  DIET_LABELS,
  PersonaSwitcher,
  RESIDENCE_LABELS,
} from "@/components/shell";

export default function MePage() {
  const persona = useActivePersona();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const { data: profile, isLoading: profileLoading } = useApi<UserProfile>(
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
  );

  const dietChip =
    profile?.diet && profile.diet !== "other" ? profile.diet : undefined;

  return (
    <div className="space-y-4">
      {/* Profile summary */}
      <Card className="space-y-3">
        {profileLoading && !profile ? (
          <div className="flex items-center gap-3">
            <Skeleton variant="circle" className="h-12 w-12" />
            <div className="flex-1 space-y-2">
              <Skeleton variant="text" className="w-1/2" />
              <Skeleton variant="text" className="w-2/3" />
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-text">
                  <User size={22} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="text-[18px] font-extrabold text-ink">
                      {profile?.name ?? "Campus Student"}
                    </h1>
                    {profile?.studentVerified && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-fresh-soft px-2 py-0.5 text-[11px] font-bold text-fresh-text">
                        <BadgeCheck size={13} strokeWidth={2} aria-hidden="true" />
                        Student Rewards
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {profile?.year ? `Year ${profile.year} · ` : ""}
                    {profile ? RESIDENCE_LABELS[profile.residenceType] : "TSEC"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {dietChip ? (
                <Chip
                  diet={dietChip}
                  selected
                  className="min-h-[36px] py-1 pointer-events-none"
                  tabIndex={-1}
                >
                  {DIET_LABELS[profile!.diet]}
                </Chip>
              ) : (
                <span className="rounded-xl border border-border px-2.5 py-1 text-[12px] font-semibold text-muted">
                  {profile ? DIET_LABELS[profile.diet] : "Any diet"}
                </span>
              )}

              {profile?.proteinGoal && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-fresh-soft px-2.5 py-1 text-[12px] font-bold text-fresh-text">
                  <Dumbbell size={14} strokeWidth={2} aria-hidden="true" />
                  Protein goal on
                </span>
              )}
            </div>
          </>
        )}
      </Card>

      {/* Quick links */}
      <Card padding="none">
        <Link href="/wallet" className="block">
          <ListItem
            divider
            interactive
            showChevron
            leading={
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-fresh-soft text-fresh-text">
                <Wallet size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
            }
            title="Swiggy Campus Wallet"
            subtitle="Skip credits & Dineout boost"
            trailing={
              <span className="text-[14px] font-extrabold text-fresh-text tnum">
                {formatINR(wallet?.balancePaise ?? 0)}
              </span>
            }
          />
        </Link>

        <Link href="/wrapped" className="block">
          <ListItem
            divider
            interactive
            showChevron
            leading={
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-blush-soft text-blush-text">
                <Award size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
            }
            title="Food Wrapped"
            subtitle="Monthly stats, protein & milestones"
          />
        </Link>

        <Link href="/onboarding" className="block">
          <ListItem
            interactive
            showChevron
            leading={
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand-text">
                <SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
            }
            title="Update food preferences"
            subtitle="Residence, diet & protein goal"
          />
        </Link>
      </Card>

      {/* Persona switcher card */}
      <Card variant="tint" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-extrabold text-ink">Demo persona switcher</p>
          <p className="text-[12px] text-muted">
            Jump between Riya, Kabir, Meera, Ops, and Admin
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setSwitcherOpen(true)}
          leftIcon={<Users size={18} strokeWidth={1.75} aria-hidden="true" />}
        >
          Switch
        </Button>
      </Card>

      {/* Synthetic data disclaimer */}
      <div className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3.5 py-3 text-[12px] text-muted">
        <Info size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
        <p>
          Data used in this demo is synthetic. Only Swiggy MCP live search/cart runs against real Swiggy data when enabled.
        </p>
      </div>

      {/* Hidden trigger since Card button opens it */}
      <PersonaSwitcher
        activePersona={persona}
        open={switcherOpen}
        onOpenChange={setSwitcherOpen}
        showTrigger={false}
      />

      <div className="flex items-center justify-center gap-1.5 pb-1 text-[11px] text-muted">
        <Sparkles size={12} strokeWidth={2} className="text-brand-text" aria-hidden="true" />
        <span>Swiggy Campus · TSEC Prototype</span>
      </div>
    </div>
  );
}
