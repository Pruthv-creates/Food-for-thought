import React, { Suspense } from "react";
import { StudentShell } from "@/components/shell";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The shell reads the path, which the build does not know for pages like /orders/[id].
  return (
    <Suspense fallback={<div className="min-h-dvh w-full bg-canvas" />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}
