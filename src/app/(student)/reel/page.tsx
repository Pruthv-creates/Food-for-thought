import type { Metadata } from "next";
import { ReelScreen } from "@/components/reel/ReelScreen";

export const metadata: Metadata = { title: "Reel to Order · Swiggy Campus" };

export default function Page() {
  return <ReelScreen />;
}
