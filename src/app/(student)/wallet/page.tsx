import { Suspense } from "react";
import { WalletClient } from "@/components/engine/WalletClient";

export default function WalletPage() {
  return (
    <Suspense fallback={null}>
      <WalletClient />
    </Suspense>
  );
}
