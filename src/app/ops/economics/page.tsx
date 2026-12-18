import { Suspense } from "react";
import { EconomicsClient } from "@/components/engine/EconomicsClient";

export default function OpsEconomicsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <EconomicsClient />
    </Suspense>
  );
}
