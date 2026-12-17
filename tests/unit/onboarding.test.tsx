import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import OnboardingPage from "@/app/(student)/onboarding/page";
import { ToastProvider } from "@/components/ui";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: pushMock,
  }),
}));

describe("OnboardingPage", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    pushMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("collects residence, diet, proteinGoal, and year and saves via PATCH /api/me", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            id: "u_riya",
            persona: "riya",
            name: "Riya Sharma",
            year: 3,
            residenceType: "hostel_no_mess",
            diet: "jain",
            proteinGoal: false,
            hostelId: "h1",
            dropPointId: "dp1",
            studentVerified: true,
            onboarded: true,
          },
        }),
        { status: 200 },
      ),
    );
    global.fetch = fetchMock;

    render(
      <ToastProvider>
        <OnboardingPage />
      </ToastProvider>,
    );

    // Step 1: pick Hostel (no mess)
    fireEvent.click(screen.getByRole("button", { name: /hostel \(no mess\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    // Step 2: pick Jain
    fireEvent.click(screen.getByRole("button", { name: /jain/i }));
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    // Step 3: toggle protein goal off + select Year 3 + Finish
    fireEvent.click(screen.getByRole("switch", { name: /track protein goal/i }));
    fireEvent.click(screen.getByRole("button", { name: /year 3/i }));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /finish setup/i }));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/me");
    expect(init.method).toBe("PATCH");
    expect(new Headers(init.headers).get("x-persona")).toBe("riya");
    expect(JSON.parse(init.body as string)).toEqual({
      residenceType: "hostel_no_mess",
      diet: "jain",
      proteinGoal: false,
      year: 3,
      onboarded: true,
    });

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(pushMock).toHaveBeenCalledWith("/home");
  });
});
