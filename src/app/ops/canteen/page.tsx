import { Suspense } from "react";
import { OpsCanteenClient } from "@/components/engine/OpsCanteenClient";

export default function OpsCanteenPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <OpsCanteenClient />
    </Suspense>
  );
}
