import { Suspense } from "react";
import { KitchensClient } from "@/components/engine/KitchensClient";

export default function OpsKitchensPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <KitchensClient />
    </Suspense>
  );
}
