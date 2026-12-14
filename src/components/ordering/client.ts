import {
  fixtureCart,
  fixtureTracking,
} from "@/lib/logistics/fixtures";
import { personaKey } from "@/lib/logistics/demo";
import { apiResponse } from "@/contracts/common";
import { z } from "zod";

export async function api(path: string, body?: unknown): Promise<unknown> {
  const persona = location.pathname.startsWith("/ops/")
    ? "ops"
    : personaKey(localStorage.persona);
  const url = new URL(path, location.origin + "/api/");
  // Keep the mock in D2 until Pruthvi's gateway is available.
  if (url.pathname === "/api/swiggy/cart")
    return fixtureCart(persona, body);
  if (path.startsWith("swiggy/orders/"))
    return fixtureTracking(persona, path.split("/")[2]);
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "x-persona": persona, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = apiResponse(z.unknown()).parse(await res.json());
  if (!result.ok) {
    const details = z
      .object({
        retryAfter: z.number().optional(),
        nextWindowId: z.string().nullish(),
      })
      .safeParse(result.error.details);
    const retry = details.data?.retryAfter;
    throw Object.assign(
      new Error(
        result.error.message + (retry ? " • Retry in " + retry + "s" : ""),
      ),
      { nextWindowId: details.data?.nextWindowId },
    );
  }
  return result.data;
}
