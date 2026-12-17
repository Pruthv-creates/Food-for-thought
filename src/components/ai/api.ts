import type { z } from "zod";
import { apiResponse, type ApiResponse } from "@/contracts/common";

class CallError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

/**
 * Calls our API as the current persona and returns validated data. Throws an Error whose message can be shown.
 * `body` is sent as JSON, or as an upload when it is FormData. Without a body it is a GET unless `method` says otherwise.
 */
export async function callApi<T>(path: string, schema: z.ZodType<T>, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const upload = body instanceof FormData;
  let parsed: ApiResponse<T>;
  try {
    const res = await fetch(path, {
      method,
      // For an upload the browser writes the content type itself, with the boundary between the parts.
      headers: { ...(upload ? {} : { "content-type": "application/json" }), "x-persona": localStorage.getItem("persona") ?? "riya" },
      body: upload ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    parsed = apiResponse(schema).parse(await res.json()) as ApiResponse<T>;
  } catch {
    // Network and malformed-response errors have no message worth showing.
    throw new Error("We couldn't connect. Check your internet and try again.");
  }
  if (!parsed.ok) throw new CallError(parsed.error.message, parsed.error.code);
  return parsed.data;
}

/** Sending the same thing again gives the same answer, so there is no point in a "Try again" button. */
export const isFinal = (e: unknown) => e instanceof CallError && e.code === "BAD_REQUEST";
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
