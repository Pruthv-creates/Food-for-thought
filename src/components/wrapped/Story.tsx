"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import type { Wrapped } from "@/contracts/engine";
import { ShareSlide } from "./ShareSlide";
import type { Slide, SlideId } from "./slides";

const SLIDE_MS = 3000;
const SWIPE_PX = 40;

/** The same in light and dark mode. Every pair has enough contrast for small text. */
const COLOURS: Record<SlideId, { slide: string; shape: string }> = {
  intro: { slide: "bg-[#fc8019] text-[#1c1c1c]", shape: "bg-[#ff9b45]" },
  dish: { slide: "bg-[#3b2e26] text-[#ffede4]", shape: "bg-[#fc8019]" },
  pass: { slide: "bg-[#ffd9b8] text-[#1c1c1c]", shape: "bg-[#fc8019]" },
  protein: { slide: "bg-[#ff5c8a] text-[#1c1c1c]", shape: "bg-[#ff85a7]" },
  saved: { slide: "bg-[#006c48] text-white", shape: "bg-[#1ba672]" },
  credit: { slide: "bg-[#0b3d2c] text-white", shape: "bg-[#1ba672]" },
  rank: { slide: "bg-[#fc8019] text-[#1c1c1c]", shape: "bg-[#ff5c8a]" },
  milestone: { slide: "bg-[#ffebf1] text-[#1c1c1c]", shape: "bg-[#ff5c8a]" },
  share: { slide: "bg-[#1c1c1c] text-white", shape: "bg-[#1c1c1c]" },
};

export function Story({ data, slides }: { data: Wrapped; slides: Slide[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const timer = useRef<Animation | null>(null);
  const swipeFrom = useRef<number | null>(null);
  const swiped = useRef(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const last = slides.length - 1;
  const slide = slides[index];
  const colours = COLOURS[slide.id];
  const next = useCallback(() => setIndex((i) => Math.min(last, i + 1)), [last]);
  const back = () => setIndex((i) => Math.max(0, i - 1));
  const close = () => router.push("/me");

  // A real modal dialog: the browser keeps the focus inside and covers the app's bars
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // The filling bar is the clock, so what you see is exactly what is left.
  // With reduced motion there is no clock: the slides wait for a tap.
  useEffect(() => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (index === last || still || !bar.current?.animate) return;
    const fill = bar.current.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: SLIDE_MS });
    fill.onfinish = next;
    timer.current = fill;
    return () => {
      fill.onfinish = null;
      fill.cancel();
      timer.current = null;
    };
  }, [index, last, next]);

  useEffect(() => {
    if (paused) timer.current?.pause();
    else timer.current?.play();
  }, [paused, index]);

  const tap = (go: () => void) => () => {
    if (!swiped.current) go(); // a swipe also ends in a click
    swiped.current = false;
  };
  const iconButton =
    "grid size-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current";

  return (
    <dialog
      ref={dialog}
      aria-label={data.campusFallback ? "Campus Wrapped" : "Food Wrapped"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") back();
      }}
      onPointerDown={(e) => {
        swipeFrom.current = e.clientX;
        swiped.current = false;
      }}
      onPointerUp={(e) => {
        const moved = swipeFrom.current === null ? 0 : e.clientX - swipeFrom.current;
        swipeFrom.current = null;
        if (Math.abs(moved) < SWIPE_PX) return;
        swiped.current = true;
        if (moved < 0) next();
        else back();
      }}
      className={`m-auto h-dvh max-h-none w-full max-w-[430px] touch-pan-y select-none overflow-clip p-0 transition-colors duration-300 backdrop:bg-black/80 ${colours.slide}`}
    >
      <div className="relative flex h-full flex-col px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="relative z-20 flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-current/25">
              <span
                ref={i === index ? bar : undefined}
                className={`block h-full origin-left rounded-full bg-current ${i <= index ? "" : "scale-x-0"}`}
              />
            </span>
          ))}
        </div>
        <div className="relative z-20 flex items-center justify-between py-1">
          <p className="text-[13px] font-bold" aria-live="polite">
            <span className="sr-only">Slide </span>
            {index + 1} of {slides.length}
          </p>
          <div className="flex">
            {index === last ? (
              <button type="button" aria-label="Watch again" className={iconButton} onClick={() => setIndex(0)}>
                <RotateCcw size={20} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={paused ? "Play" : "Pause"}
                className={iconButton}
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
              </button>
            )}
            <button type="button" aria-label="Close" className={iconButton} onClick={close}>
              <X size={22} aria-hidden="true" />
            </button>
          </div>
        </div>

        {slide.id === "share" ? (
          <ShareSlide data={data} />
        ) : (
          <>
            <motion.span
              key={`${slide.id}-shape`}
              aria-hidden="true"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 90, damping: 14 }}
              className={`absolute -right-24 top-24 size-72 rounded-full ${colours.shape}`}
            />
            <div key={slide.id} className="relative flex flex-1 flex-col justify-end gap-3 pb-16">
              <Rise delay={0.05}>
                <p className="text-[17px] font-bold">{slide.label}</p>
              </Rise>
              <Rise delay={0.15}>
                <h2 className="text-balance break-words text-[52px] font-extrabold leading-[1.02] tracking-tight">
                  {slide.big}
                </h2>
              </Rise>
              {slide.progress && (
                <Rise delay={0.25}>
                  <div
                    role="img"
                    aria-label={`${slide.progress.value} of ${slide.progress.target}`}
                    className="h-3 overflow-hidden rounded-full bg-current/15"
                  >
                    <div
                      className="h-full rounded-full bg-[#ff5c8a]"
                      style={{ width: `${(slide.progress.value / slide.progress.target) * 100}%` }}
                    />
                  </div>
                </Rise>
              )}
              <Rise delay={0.3}>
                <p className="max-w-[34ch] text-[17px] font-medium leading-snug">{slide.note}</p>
              </Rise>
            </div>
            <div className="absolute inset-0 z-10 flex">
              <button
                type="button"
                aria-label="Previous slide"
                disabled={index === 0}
                onClick={tap(back)}
                className="w-1/3 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
              />
              <button
                type="button"
                aria-label="Next slide"
                onClick={tap(next)}
                className="flex-1 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
              />
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

function Rise({ delay, children }: { delay: number; children: React.ReactNode }) {
  return (
    <motion.div initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay, duration: 0.4, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
