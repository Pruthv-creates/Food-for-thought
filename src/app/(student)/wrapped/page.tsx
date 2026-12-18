import type { Metadata } from "next";
import { Suspense } from "react";
import { WrappedScreen } from "@/components/wrapped/WrappedScreen";

export const metadata: Metadata = { title: "Food Wrapped · Swiggy Campus" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <WrappedScreen />
    </Suspense>
  );
}
