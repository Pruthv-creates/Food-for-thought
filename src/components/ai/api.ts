import type { z } from "zod";
import { apiResponse, type ApiResponse } from "@/contracts/common";

/** Calls our API as the current persona and returns validated data. Throws an Error whose message can be shown. */
export async function callApi<T>(path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
  let parsed: ApiResponse<T>;
  try {
    const res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", "x-persona": localStorage.getItem("persona") ?? "riya" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    parsed = apiResponse(schema).parse(await res.json()) as ApiResponse<T>;
  } catch {
    // Network and malformed-response errors have no message worth showing.
    throw new Error("We couldn't reach the concierge. Check your connection and try again.");
  }
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.data;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
