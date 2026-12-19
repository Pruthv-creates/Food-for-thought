import type { Metadata } from "next";
import { Suspense } from "react";
import { SwipeScreen } from "@/components/swipe";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Swipe · Swiggy Campus",
};

async function SwipeLoader({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "order" ? "order" : "plan";
  return <SwipeScreen initialMode={mode} />;
}

export default function SwipePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton variant="card" className="h-[420px]" />}>
      <SwipeLoader searchParams={searchParams} />
    </Suspense>
  );
}
