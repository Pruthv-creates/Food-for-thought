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
    const fetchMock = vi.fn().mockImplementation(async () =>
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

    const patches = (fetchMock.mock.calls as [string, RequestInit][]).filter(([, i]) => i.method === "PATCH");
    expect(patches).toHaveLength(1);
    const [url, init] = patches[0];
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

  it("starts from the saved profile, so a Jain student stays Jain", async () => {
    window.localStorage.setItem("persona", "meera");
    // /api/me does not exist yet: the mock profile answers.
    global.fetch = vi.fn().mockImplementation(async () => new Response("not found", { status: 404 }));
    render(
      <ToastProvider>
        <OnboardingPage />
      </ToastProvider>,
    );
    await act(async () => {});
    expect(screen.getByRole("button", { name: /hostel \(no mess\)/i })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("button", { name: /jain/i })).toHaveAttribute("aria-pressed", "true");
  });
});
