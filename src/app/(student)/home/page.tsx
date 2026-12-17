import React from "react";
import Link from "next/link";
import { Clapperboard, Sparkles, UtensilsCrossed } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function HomePage() {
  return (
    <div className="space-y-4">
      <Card variant="tint" className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-soft px-2.5 py-1 text-[12px] font-bold text-brand-text">
          <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
          Swiggy Campus · TSEC
        </span>
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink">
          Campus meals, sorted.
        </h1>
        <p className="text-[14px] text-muted">
          Say how many you are and your budget, in English, Hindi or Hinglish, and our AI finds food that fits.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/ask">
            <Button size="sm" variant="primary">
              Ask Concierge
            </Button>
          </Link>
          <Link href="/me">
            <Button size="sm" variant="secondary" leftIcon={<UtensilsCrossed size={16} strokeWidth={1.75} aria-hidden="true" />}>
              Profile &amp; Diet
            </Button>
          </Link>
        </div>
      </Card>
      <Link href="/reel" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <Card interactive className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-md bg-blush-soft text-blush-text">
            <Clapperboard size={24} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>
            <span className="block text-[17px] font-extrabold">Reel to order</span>
            <span className="block text-[14px] text-muted">Saw a dish in a reel? Add a screenshot and order it.</span>
          </span>
        </Card>
      </Link>
    </div>
  );
}
