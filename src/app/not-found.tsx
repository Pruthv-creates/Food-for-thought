import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Swiggy Campus" };

/** Also shown for tabs and links whose page is not built yet, so nobody gets stuck. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center gap-3 p-6">
      <h1 className="text-[24px] font-extrabold tracking-tight text-ink">This page isn&apos;t ready yet</h1>
      <p className="text-[15px] leading-relaxed text-muted">Go back home, or ask our AI to find you some food.</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link href="/home" className="inline-flex min-h-12 items-center rounded-xl bg-brand px-5 text-[15px] font-bold text-on-brand">
          Go home
        </Link>
        <Link href="/ask" className="inline-flex min-h-12 items-center rounded-xl border border-border-strong bg-surface px-5 text-[15px] font-bold text-ink">
          Ask for food
        </Link>
      </div>
    </main>
  );
}
