import type { Metadata } from "next";
import { HomeScreen } from "@/components/home";

export const metadata: Metadata = {
  title: "Home · Swiggy Campus",
};

export default function HomePage() {
  return <HomeScreen />;
}
