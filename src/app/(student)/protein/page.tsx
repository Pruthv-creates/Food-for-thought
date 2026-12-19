import type { Metadata } from "next";
import { Suspense } from "react";
import { ProteinScreen } from "@/components/protein";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Protein per ₹ · Swiggy Campus",
};

async function ProteinLoader({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(raw)) {
    normalized[k] = Array.isArray(v) ? v[0] : v;
  }
  return <ProteinScreen initialQuery={normalized} />;
}

export default function ProteinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Skeleton variant="card" className="h-[420px]" />}>
      <ProteinLoader searchParams={searchParams} />
    </Suspense>
  );
}
