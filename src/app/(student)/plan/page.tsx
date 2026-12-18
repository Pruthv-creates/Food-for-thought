import { Suspense } from "react";
import { PlanClient } from "@/components/engine/PlanClient";

export default function PlanPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <PlanClient />
    </Suspense>
  );
}
