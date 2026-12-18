import { Suspense } from "react";
import { OpsClient } from "@/components/engine/OpsClient";

export default function OpsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <OpsClient />
    </Suspense>
  );
}
