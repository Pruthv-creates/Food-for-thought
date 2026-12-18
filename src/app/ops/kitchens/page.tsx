import { Suspense } from "react";
import { KitchensClient } from "@/components/engine/KitchensClient";

export default function OpsKitchensPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <KitchensClient />
    </Suspense>
  );
}
