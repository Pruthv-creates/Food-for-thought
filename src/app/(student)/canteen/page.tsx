import { Suspense } from "react";
import { CanteenClient } from "@/components/engine/CanteenClient";

export default function CanteenPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <CanteenClient />
    </Suspense>
  );
}
