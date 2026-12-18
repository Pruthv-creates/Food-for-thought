import { Suspense } from "react";
import { AdminClient } from "@/components/engine/AdminClient";

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <AdminClient />
    </Suspense>
  );
}
