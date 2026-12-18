"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { Milestone, Wrapped } from "@/contracts/engine";
import { apiGet, useActivePersona, useApi } from "@/lib/client/api";
import { buildSlides, isEmpty, monthName } from "./slides";
import { Story } from "./Story";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** /wrapped, or /wrapped?month=2026-11 for an older month. */
export function WrappedScreen() {
  const persona = useActivePersona();
  const asked = useSearchParams().get("month") ?? "";
  const query = MONTH.test(asked) ? `?month=${asked}` : "";

  // No reload on focus: the slides must not change while someone watches them
  const once = { revalidateOnFocus: false };
  const wrapped = useApi(`wrapped${query}`, () => apiGet(`/api/wrapped${query}`, Wrapped), once);
  const milestones = useApi("milestones", () => apiGet("/api/milestones", z.array(Milestone)), once);

  if (wrapped.error && !wrapped.data) {
    return (
      <EmptyState
        title="Your Wrapped didn't load"
        description="Check your connection and try again."
        action={<Button onClick={() => void wrapped.refresh()}>Try again</Button>}
      />
    );
  }
  if (!wrapped.data || (!milestones.data && !milestones.error)) {
    return (
      <div role="status" aria-label="Loading your Wrapped" className="flex flex-1 flex-col gap-3">
        <Skeleton variant="text" className="w-1/2" />
        <Skeleton variant="card" className="min-h-[60vh] flex-1" />
      </div>
    );
  }
  if (isEmpty(wrapped.data)) {
    return (
      <EmptyState
        title={`Nothing for ${monthName(wrapped.data.month)} yet`}
        description="Order a meal or two and your Wrapped will be here."
        action={
          <Link href="/ask" className="inline-flex min-h-[44px] items-center font-bold text-brand-text">
            Find something to eat
          </Link>
        }
      />
    );
  }
  return (
    <Story
      key={`${persona}${query}`}
      data={wrapped.data}
      slides={buildSlides(wrapped.data, milestones.data ?? [])}
    />
  );
}
