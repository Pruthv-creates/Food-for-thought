/**
 * Uniform API responses for every route handler.
 * Usage:
 *   export const GET = withErrors(async (req) => ok(await doThing()));
 */
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { ErrorCode } from "@/contracts/common";

export class ApiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public status = 400,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true as const, data }, init);
}

export function fail(code: ErrorCode, message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false as const, error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status },
  );
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response> | Response;

/** Wraps a route handler: ZodError → 400, ApiError → its status, anything else → 500 with a safe message. */
export function withErrors<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ZodError) {
        return fail("BAD_REQUEST", "Invalid request", 400, err.issues);
      }
      if (err instanceof ApiError) {
        return fail(err.code, err.message, err.status, err.details);
      }
      console.error("[api] unhandled error", err);
      return fail("INTERNAL", "Something went wrong. Please try again.", 500);
    }
  };
}

/** Parse a URL's query string with a zod schema (throws ZodError → 400). */
export function parseQuery<T>(req: Request, schema: { parse: (v: unknown) => T }): T {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  return schema.parse(params);
}

/** Parse a JSON body with a zod schema (throws ZodError → 400). */
export async function parseBody<T>(req: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Body must be valid JSON");
  }
  return schema.parse(json);
}
