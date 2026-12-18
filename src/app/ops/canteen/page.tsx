import { Suspense } from "react";
import { OpsCanteenClient } from "@/components/engine/OpsCanteenClient";

export default function OpsCanteenPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <OpsCanteenClient />
    </Suspense>
  );
}
