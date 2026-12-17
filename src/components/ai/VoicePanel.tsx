"use client";

import { clsx } from "clsx";
import { Loader2, Mic } from "lucide-react";
import type { VoiceLang, useSpeech } from "./useSpeech";

const LANGS: [VoiceLang, string][] = [["hi-IN", "Hindi or Hinglish"], ["en-IN", "English"]];

/** Takes the place of the text box while the student is talking. */
export function VoicePanel({ speech }: { speech: ReturnType<typeof useSpeech> }) {
  const { state } = speech;
  if (state === "writing")
    return (
      <div role="status" className="flex min-h-12 items-center gap-3 text-[17px] font-semibold">
        <Loader2 size={22} aria-hidden className="motion-safe:animate-spin" />
        Writing down what you said
      </div>
    );
  return (
    <section aria-label="Listening" className="w-full">
      <div className="flex items-center gap-4">
        <span aria-hidden className="relative grid size-12 shrink-0 place-items-center rounded-full bg-[#FC8019] text-[#1C1C1C]">
          <span className="absolute inset-0 rounded-full bg-[#FC8019] opacity-50 motion-safe:animate-ping" />
          <Mic size={22} className="relative" />
        </span>
        <p className={clsx("min-w-0 flex-1 break-words text-[17px] leading-snug", speech.heard ? "font-semibold" : "text-[#686B78] dark:text-[#A9ABB5]")}>
          {speech.heard || (state === "recording" ? "Say it now: how many people, your budget and the food." : "Listening. Say how many people, your budget and the food.")}
        </p>
      </div>
      <div role="group" aria-label="Language you speak" className="mt-4 flex flex-wrap gap-2">
        {LANGS.map(([lang, label]) => (
          <button key={lang} type="button" aria-pressed={speech.lang === lang} onClick={() => speech.lang !== lang && speech.changeLang(lang)} className={clsx("min-h-11 rounded-full border px-4 text-[14px] font-semibold", speech.lang === lang ? "border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-white dark:bg-white dark:text-[#1C1C1C]" : "border-black/15 bg-white dark:border-white/20 dark:bg-transparent")}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={speech.cancel} className="min-h-12 flex-1 rounded-2xl border border-black/15 font-semibold dark:border-white/20">
          Cancel
        </button>
        <button type="button" disabled={state === "live" && !speech.heard} onClick={speech.finish} className="min-h-12 flex-1 rounded-2xl bg-[#FC8019] font-extrabold text-[#1C1C1C] disabled:opacity-45">
          Done
        </button>
      </div>
      <p className="mt-3 text-[13px] text-[#686B78] dark:text-[#A9ABB5]">{state === "recording" ? "Your recording is turned into text and not kept." : "Your browser turns speech into text. We never get the recording."}</p>
    </section>
  );
}
