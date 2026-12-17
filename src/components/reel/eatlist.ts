"use client";

/** Places to try later. Kept in this browser, one list per persona, until a table exists (D-027). */
import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import type { Persona } from "@/contracts/common";

const Place = z.object({ name: z.string(), city: z.string().nullable() });
export type Place = z.infer<typeof Place>;

const MAX_PLACES = 30;
const keyOf = (persona: Persona) => `eatlist:${persona}`;
const listeners = new Set<() => void>();

function parse(raw: string | null): Place[] {
  try {
    return z.array(Place).parse(JSON.parse(raw ?? "[]"));
  } catch {
    return [];
  }
}
const same = (a: Place, b: Place) => a.name === b.name && a.city === b.city;

function write(persona: Persona, places: Place[]): boolean {
  try {
    localStorage.setItem(keyOf(persona), JSON.stringify(places.slice(0, MAX_PLACES)));
  } catch {
    return false; // storage is full or blocked
  }
  listeners.forEach((l) => l());
  return true;
}

/** False when the browser would not store it. */
export function saveToEatlist(persona: Persona, place: Place): boolean {
  return write(persona, [place, ...parse(localStorage.getItem(keyOf(persona))).filter((p) => !same(p, place))]);
}

export function removeFromEatlist(persona: Persona, place: Place): void {
  write(persona, parse(localStorage.getItem(keyOf(persona))).filter((p) => !same(p, place)));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useEatlist(persona: Persona): Place[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(keyOf(persona)), () => null);
  return useMemo(() => parse(raw), [raw]);
}
