import { Suspense } from "react";
import { CanteenClient } from "@/components/engine/CanteenClient";

export default function CanteenPage() {
  return (
    <Suspense fallback={null}>
      <CanteenClient />
    </Suspense>
  );
}
