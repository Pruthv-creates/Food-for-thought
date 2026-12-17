import type { Metadata } from "next";
import { EvalsScreen } from "@/components/ai/EvalsScreen";

export const metadata: Metadata = { title: "AI scorecard · Swiggy Campus" };

export default function Page() {
  return <EvalsScreen />;
}
