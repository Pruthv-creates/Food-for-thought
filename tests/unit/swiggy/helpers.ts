import { ApiError } from "@/lib/api/respond";
import { MockGateway, createMockState, type MockState } from "@/lib/swiggy/mock/MockGateway";
import type { Persona } from "@/contracts/common";

/** Tuesday 15 Dec 2026, 10:00 IST. */
export const T0 = Date.parse("2026-12-15T10:00:00+05:30");

export function mock(persona: Persona = "riya", state: MockState = createMockState(), clock = { now: T0 }) {
  return { gw: new MockGateway(persona, { state, now: () => clock.now, latency: false, timeScale: 1 }), state, clock };
}

export async function apiError(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error("expected an ApiError");
}
