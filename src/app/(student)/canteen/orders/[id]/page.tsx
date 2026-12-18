import { Suspense } from "react";
import { CanteenOrderClient } from "@/components/engine/CanteenOrderClient";

export default async function CanteenOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <CanteenOrderClient orderId={id} />
    </Suspense>
  );
}
