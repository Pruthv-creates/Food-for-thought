"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download } from "lucide-react";
import type { Wrapped } from "@/contracts/engine";
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from "./drawCard";
import { shareCard } from "./slides";

const canCopy = () => typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);

export function ShareSlide({ data }: { data: Wrapped }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [money, setMoney] = useState(false);
  const [protein, setProtein] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const draw = () => {
      const ctx = active ? canvas.current?.getContext("2d") : null;
      if (ctx) drawCard(ctx, shareCard(data, { money, protein }), getComputedStyle(document.body).fontFamily);
    };
    draw();
    void document.fonts?.ready.then(draw); // again once the app's own font is there
    return () => {
      active = false;
    };
  }, [data, money, protein]);

  const toPng = () =>
    new Promise<Blob>((resolve, reject) =>
      canvas.current!.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"),
    );

  async function save() {
    try {
      const url = URL.createObjectURL(await toPng());
      const link = document.createElement("a");
      link.href = url;
      link.download = `food-wrapped-${data.month}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Image saved");
    } catch {
      setMessage("Could not save the image. Take a screenshot instead.");
    }
  }

  async function copy() {
    try {
      // The promise goes in as it is: Safari only allows a copy that starts inside the tap
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng() })]);
      setMessage("Image copied");
    } catch {
      setMessage("Could not copy. Save the image instead.");
    }
  }

  const button =
    "inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-md px-4 text-[15px] font-bold transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 text-white">
      <h2 className="text-[22px] font-extrabold tracking-tight">Share your month</h2>
      <canvas
        ref={canvas}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        role="img"
        aria-label={`Share card: ${cardText(data, money, protein)}`}
        className="mx-auto aspect-[9/16] min-h-0 max-w-full flex-1 rounded-lg shadow-sheet"
      />
      <fieldset className="grid gap-1">
        <legend className="sr-only">What to show on the card</legend>
        <Toggle label="Show savings and credit" checked={money} onChange={setMoney} />
        <Toggle label="Show protein" checked={protein} onChange={setProtein} />
      </fieldset>
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} className={`${button} bg-brand text-[#1c1c1c]`}>
          <Download size={18} aria-hidden="true" /> Save image
        </button>
        {canCopy() && (
          <button type="button" onClick={() => void copy()} className={`${button} bg-white/15`}>
            <Copy size={18} aria-hidden="true" /> Copy image
          </button>
        )}
      </div>
      <p role="status" className="min-h-5 text-center text-[13px] text-white/85">
        {message}
      </p>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-[14px] font-semibold">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-brand"
      />
    </label>
  );
}

function cardText(data: Wrapped, money: boolean, protein: boolean): string {
  const card = shareCard(data, { money, protein });
  return [card.title, card.dish, ...card.facts.map((f) => `${f.label} ${f.value}`)].filter(Boolean).join(", ");
}
