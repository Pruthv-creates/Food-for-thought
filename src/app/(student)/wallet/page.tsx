import { Suspense } from "react";
import { WalletClient } from "@/components/engine/WalletClient";

export default function WalletPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF8F5]" />}>
      <WalletClient />
    </Suspense>
  );
}
