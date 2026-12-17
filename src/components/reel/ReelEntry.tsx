"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { ImageUp, X } from "lucide-react";
import type { ReelTextRequest } from "@/contracts/ai";
import type { Persona } from "@/contracts/common";
import { Button, Input, cn } from "@/components/ui";
import { removeFromEatlist, useEatlist } from "./eatlist";
import { IMAGE_TYPES, fileProblem, readText } from "./input";

const DEMOS = [
  ["same-restaurant.jpg", "Butter chicken"],
  ["delhi-chole-bhature.jpg", "Chole bhature"],
  ["rooftop-cafe.jpg", "Rooftop café"],
  ["recipe-paneer-bhurji.jpg", "Paneer recipe"],
  ["blurry.jpg", "Blurry reel"],
  ["not-food.jpg", "Not food"],
] as const;

/** Meat on the picture. Shown only to students who eat it. */
const MEAT_DEMOS = ["same-restaurant.jpg"];

type Props = { persona: Persona; /** The diet chips. */ filters: ReactNode; showMeat: boolean; onFile: (file: File) => void; onText: (request: ReelTextRequest) => void };

/** First step of /reel: a screenshot (chosen, dropped or pasted), a caption, or one of the demo reels. */
export function ReelEntry({ persona, filters, showMeat, onFile, onText }: Props) {
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const eatlist = useEatlist(persona);

  function take(file: File | undefined) {
    if (!file) return;
    const wrong = fileProblem(file);
    setProblem(wrong);
    if (!wrong) onFile(file);
  }
  const latest = useRef(take);
  useEffect(() => {
    latest.current = take;
  });
  useEffect(() => {
    // A copied screenshot can be pasted anywhere on the page. Pasted text still goes to the text box.
    const onPaste = (e: ClipboardEvent) => latest.current(e.clipboardData?.files[0]);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  async function demo(name: string) {
    try {
      const res = await fetch(`/demo-reels/${name}`);
      if (!res.ok) throw new Error();
      take(new File([await res.blob()], name, { type: "image/jpeg" }));
    } catch {
      setProblem("That demo reel didn't load. Try again.");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Saw it in a reel? Order it.</h1>
        <p className="mb-2 mt-4 text-[14px] font-semibold">What do you eat?</p>
        {filters}
      </header>

      <div>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            take(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
            "focus-within:ring-2 focus-within:ring-brand",
            over ? "border-brand bg-brand-soft" : "border-border-strong bg-surface",
          )}
        >
          <input
            type="file"
            accept={IMAGE_TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              take(e.target.files?.[0]);
              e.target.value = ""; // choosing the same file again must work
            }}
          />
          <ImageUp size={32} strokeWidth={1.75} aria-hidden="true" className="text-brand-text" />
          <span className="text-[18px] font-extrabold">Drop a reel screenshot</span>
          <span className="text-[14px] text-muted">Tap to choose one, or paste it here</span>
        </label>
        {problem && <p role="alert" className="mt-2 text-[14px] font-semibold text-danger">{problem}</p>}
        <p className="mt-2 text-[13px] text-muted">We don&apos;t keep your screenshot.</p>
      </div>

      <TextSearch label="Or paste the caption" placeholder="Caption, or a dish name" onText={onText} />

      <section aria-labelledby="demo-reels">
        <h2 id="demo-reels" className="text-[16px] font-extrabold">No reel handy? Try one of ours</h2>
        <ul className="-mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-2">
          {DEMOS.filter(([file]) => showMeat || !MEAT_DEMOS.includes(file)).map(([file, label]) => (
            <li key={file} className="w-28 shrink-0">
              <button type="button" onClick={() => void demo(file)} className="w-full cursor-pointer rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <Image src={`/demo-reels/${file}`} alt="" width={112} height={150} unoptimized className="h-36 w-28 rounded-md object-cover" />
                <span className="mt-1.5 block text-[13px] font-semibold leading-tight">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {eatlist.length > 0 && (
        <section aria-labelledby="eatlist">
          <h2 id="eatlist" className="text-[16px] font-extrabold">Your Eatlist</h2>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
            {eatlist.map((p) => (
              <li key={`${p.name}|${p.city}`} className="flex items-center justify-between gap-3 py-1 pl-4 pr-1">
                <span className="min-w-0 text-[15px]">
                  <span className="font-semibold">{p.name}</span>
                  {p.city && <span className="text-muted">, {p.city}</span>}
                </span>
                <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removeFromEatlist(persona, p)} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <X size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Also used when the reel could not be read, to ask for the dish by name. */
export function TextSearch({ label, placeholder, onText }: { label: string; placeholder: string; onText: Props["onText"] }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  function submit(e: FormEvent) {
    e.preventDefault();
    const request = readText(text);
    if ("problem" in request) setProblem(request.problem);
    else onText(request);
  }
  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <Input
        label={label}
        placeholder={placeholder}
        value={text}
        maxLength={2000}
        error={problem}
        enterKeyHint="search"
        className="flex-1"
        onChange={(e) => {
          setText(e.target.value);
          setProblem(undefined);
        }}
      />
      <Button type="submit" variant="secondary" className={problem && "mb-6"}>Find</Button>
    </form>
  );
}
