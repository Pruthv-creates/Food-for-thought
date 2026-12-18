import { Suspense } from "react";
import { OpsClient } from "@/components/engine/OpsClient";

export default function OpsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <OpsClient />
    </Suspense>
  );
}
