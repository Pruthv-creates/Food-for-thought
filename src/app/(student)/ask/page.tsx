import type { Metadata } from "next";
import { AskScreen } from "@/components/ai/AskScreen";

export const metadata: Metadata = { title: "Ask · Swiggy Campus" };

export default function Page() {
  return <AskScreen />;
}
