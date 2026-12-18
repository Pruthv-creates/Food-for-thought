"use client";

import type { ApiResponse, Persona } from "@/contracts/common";
import { getActivePersona, invalidateApiCache, useActivePersona } from "@/lib/client/api";

export { getActivePersona, invalidateApiCache, useActivePersona };

export async function engineFetch<T>(
  url: string,
  init?: RequestInit & { persona?: Persona },
): Promise<T> {
  const persona = init?.persona ?? getActivePersona();
  const headers = new Headers(init?.headers);
  headers.set("x-persona", persona);
  if (init?.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  const json = (await res.json()) as ApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.error?.message || `Request failed (${res.status})`);
  }
  return json.data;
}
