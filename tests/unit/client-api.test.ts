import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  ApiError,
  apiGet,
  apiPatch,
  apiPost,
  getActivePersona,
  PERSONA_STORAGE_KEY,
  setActivePersona,
} from "@/lib/client/api";
import { UserProfile } from "@/contracts/engine";

const ItemSchema = z.object({ id: z.string(), count: z.number().int() });

describe("client/api", () => {
  const originalFetch = global.fetch;
  const originalMocksEnv = process.env.NEXT_PUBLIC_USE_MOCKS;

  beforeEach(() => {
    window.localStorage.clear();
    delete process.env.NEXT_PUBLIC_USE_MOCKS;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalMocksEnv === undefined) {
      delete process.env.NEXT_PUBLIC_USE_MOCKS;
    } else {
      process.env.NEXT_PUBLIC_USE_MOCKS = originalMocksEnv;
    }
    vi.restoreAllMocks();
  });

  it("injects default x-persona 'riya' and parses ok envelope", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: { id: "a1", count: 3 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    global.fetch = fetchMock;

    const data = await apiGet("/api/items", ItemSchema);
    expect(data).toEqual({ id: "a1", count: 3 });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get("x-persona")).toBe("riya");
  });

  it("injects active persona from localStorage on POST and PATCH", async () => {
    setActivePersona("kabir");
    expect(getActivePersona()).toBe("kabir");
    expect(window.localStorage.getItem(PERSONA_STORAGE_KEY)).toBe("kabir");

    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ ok: true, data: { id: "x", count: 1 } }), {
        status: 200,
      }),
    );
    global.fetch = fetchMock;

    await apiPost("/api/items", ItemSchema, { name: "paneer" });
    await apiPatch("/api/items", ItemSchema, { count: 2 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const postInit = fetchMock.mock.calls[0][1] as RequestInit;
    const patchInit = fetchMock.mock.calls[1][1] as RequestInit;
    expect(new Headers(postInit.headers).get("x-persona")).toBe("kabir");
    expect(patchInit.method).toBe("PATCH");
    expect(new Headers(patchInit.headers).get("x-persona")).toBe("kabir");
  });

  it("throws typed ApiError when envelope is ok:false", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: false,
          error: { code: "CUTOFF_PASSED", message: "Window closed at 12:15 PM" },
        }),
        { status: 409 },
      ),
    );

    await expect(apiGet("/api/windows/1", ItemSchema)).rejects.toMatchObject({
      name: "ApiError",
      code: "CUTOFF_PASSED",
      message: "Window closed at 12:15 PM",
      status: 409,
    });
  });

  it("throws ApiError on schema mismatch", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: { id: 123 } }), { status: 200 }),
    );

    await expect(apiGet("/api/items", ItemSchema)).rejects.toBeInstanceOf(ApiError);
  });

  it("returns mock data per endpoint when NEXT_PUBLIC_USE_MOCKS lists it", async () => {
    process.env.NEXT_PUBLIC_USE_MOCKS = "/api/me";
    setActivePersona("meera");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: { id: "net", count: 9 } }), {
        status: 200,
      }),
    );
    global.fetch = fetchMock;

    const me = await apiGet("/api/me", UserProfile);
    expect(me.persona).toBe("meera");
    expect(me.diet).toBe("jain");
    expect(fetchMock).not.toHaveBeenCalled();

    const other = await apiGet("/api/items", ItemSchema);
    expect(other).toEqual({ id: "net", count: 9 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
