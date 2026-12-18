"use client";

import React, { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, ShieldCheck, Store, User } from "lucide-react";
import { z } from "zod";
import type { Persona } from "@/contracts/common";
import { PersonaSummary } from "@/contracts/engine";
import {
  apiGetOrMock,
  setActivePersona,
  useApi,
} from "@/lib/client/api";
import { getMockResponse } from "@/lib/client/mocks";
import { BottomSheet, cn, Skeleton, useToast } from "@/components/ui";
import { DIET_LABELS, RESIDENCE_LABELS } from "./labels";

const PersonaListSchema = z.array(PersonaSummary);
type PersonaSummaryItem = z.infer<typeof PersonaSummary>;

export interface PersonaSwitcherProps {
  activePersona: Persona;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showTrigger?: boolean;
}

/**
 * Top-bar persona pill + BottomSheet to switch between seeded demo personas.
 * Ops and Admin personas route to `/ops` and `/admin`.
 */
export function PersonaSwitcher({
  activePersona,
  open,
  onOpenChange,
  showTrigger = true,
}: PersonaSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const { data, isLoading } = useApi<PersonaSummaryItem[]>(
    "demo:personas",
    () => apiGetOrMock("/api/demo/personas", PersonaListSchema),
    { revalidateOnFocus: false },
  );

  const personas = useMemo(() => {
    if (data && data.length > 0) return data;
    const fallback = getMockResponse("GET", "/api/demo/personas", activePersona);
    return fallback ? PersonaListSchema.parse(fallback.data) : [];
  }, [data, activePersona]);

  const current = personas.find((p) => p.persona === activePersona);
  const shortLabel = current?.name.split(" ")[0] ?? activePersona;

  const handleSelect = (item: PersonaSummaryItem) => {
    setActivePersona(item.persona);
    onOpenChange(false);

    toast({
      title: `Switched to ${item.name}`,
      description: item.description,
      variant: "info",
    });

    if (item.persona === "ops") {
      router.push("/ops");
      return;
    }
    if (item.persona === "admin") {
      router.push("/admin");
      return;
    }
    if (pathname.startsWith("/ops") || pathname.startsWith("/admin")) {
      router.push("/home");
    }
  };

  return (
    <>
      {showTrigger && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={`Switch persona, current ${shortLabel}`}
          className={cn(
            "inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-border-strong bg-surface px-2.5 py-1.5 text-[12px] font-bold text-ink shadow-card transition-colors",
            "hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer shrink-0",
          )}
        >
          <User size={15} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
          <span className="max-w-[56px] truncate">{shortLabel}</span>
          <ChevronDown size={14} strokeWidth={2} className="text-muted shrink-0" aria-hidden="true" />
        </button>
      )}

      <BottomSheet
        open={open}
        onClose={() => onOpenChange(false)}
        title="Switch demo persona"
        description="Prototype mode — no login needed (x-persona header)"
      >
        <div className="space-y-2.5">
          {isLoading && personas.length === 0 ? (
            <>
              <Skeleton variant="rect" />
              <Skeleton variant="rect" />
              <Skeleton variant="rect" />
            </>
          ) : (
            personas.map((item) => {
              const isSelected = item.persona === activePersona;
              const isInternal = item.persona === "ops" || item.persona === "admin";
              const dietChip =
                item.diet && item.diet !== "other" ? item.diet : undefined;

              return (
                <button
                  key={item.persona}
                  type="button"
                  onClick={() => handleSelect(item)}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex w-full min-h-[56px] items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                    isSelected
                      ? "border-brand bg-brand-soft/60"
                      : "border-border bg-surface hover:border-brand/50",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      {item.persona === "ops" ? (
                        <Store size={18} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
                      ) : item.persona === "admin" ? (
                        <ShieldCheck size={18} strokeWidth={1.75} className="text-fresh-text shrink-0" aria-hidden="true" />
                      ) : (
                        <User size={18} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
                      )}
                      <span className="text-[15px] font-extrabold text-ink">
                        {item.name}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-0.5 rounded-xl bg-fresh-soft px-2 py-0.5 text-[11px] font-bold text-fresh-text">
                          <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                          Active
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] text-muted">{item.description}</p>

                    {!isInternal && (item.residenceType || item.diet) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {item.residenceType && (
                          <span className="rounded-sm bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink border border-border">
                            {RESIDENCE_LABELS[item.residenceType]}
                          </span>
                        )}
                        {dietChip && (
                          <span
                            aria-hidden="true"
                            className="inline-flex min-h-[28px] items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink"
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                dietChip === "nonveg"
                                  ? "bg-diet-nonveg"
                                  : dietChip === "jain"
                                    ? "bg-diet-jain"
                                    : dietChip === "egg"
                                      ? "bg-diet-egg"
                                      : "bg-diet-veg",
                              )}
                            />
                            {DIET_LABELS[item.diet!]}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </BottomSheet>
    </>
  );
}
