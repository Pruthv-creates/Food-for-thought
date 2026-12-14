import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError, ok, parseQuery, withErrors } from "@/lib/api/respond";
import { getPersona } from "@/lib/api/persona";
import { ApiErr, apiOk } from "@/contracts/common";

const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });

describe("withErrors", () => {
  it("returns ok envelope", async () => {
    const res = await withErrors(async () => ok({ hello: "world" }))(req("http://x/"), undefined);
    const body = await res.json();
    expect(apiOk(z.object({ hello: z.string() })).parse(body).data.hello).toBe("world");
  });

  it("maps zod errors to 400", async () => {
    const handler = withErrors(async (r: Request) => ok(parseQuery(r, z.object({ lat: z.coerce.number().min(0) }))));
    const res = await handler(req("http://x/?lat=-5"), undefined);
    expect(res.status).toBe(400);
    expect(ApiErr.parse(await res.json()).error.code).toBe("BAD_REQUEST");
  });

  it("maps ApiError to its status and code", async () => {
    const res = await withErrors(async () => {
      throw new ApiError("CUTOFF_PASSED", "Window closed", 409);
    })(req("http://x/"), undefined);
    expect(res.status).toBe(409);
    expect(ApiErr.parse(await res.json()).error.code).toBe("CUTOFF_PASSED");
  });

  it("hides unknown errors behind a safe 500", async () => {
    const res = await withErrors(async () => {
      throw new Error("db password is hunter2");
    })(req("http://x/"), undefined);
    expect(res.status).toBe(500);
    const body = ApiErr.parse(await res.json());
    expect(body.error.message).not.toContain("hunter2");
  });
});

describe("getPersona", () => {
  it("defaults to riya", () => {
    expect(getPersona(req("http://x/"))).toBe("riya");
  });
  it("reads a valid header", () => {
    expect(getPersona(req("http://x/", { "x-persona": "Kabir" }))).toBe("kabir");
  });
  it("ignores unknown personas", () => {
    expect(getPersona(req("http://x/", { "x-persona": "hacker" }))).toBe("riya");
  });
});
