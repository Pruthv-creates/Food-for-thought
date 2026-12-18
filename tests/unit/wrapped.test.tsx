import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildSlides, shareCard } from "@/components/wrapped/slides";
import { WrappedScreen } from "@/components/wrapped/WrappedScreen";
import type { Milestone, Wrapped } from "@/contracts/engine";
import { invalidateApiCache } from "@/lib/client/api";

const push = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(search),
}));

const full: Wrapped = {
  month: "2026-12",
  campusFallback: false,
  topDish: "Jain Chole",
  passMeals: 12,
  proteinTotalG: 480,
  savedVsSoloPaise: 66696,
  creditEarnedPaise: 22800,
  creditUsedPaise: 0,
  campusPercentile: 88,
  nextMilestone: null,
};
const nothing: Wrapped = {
  ...full, topDish: null, passMeals: 0, proteinTotalG: 0, savedVsSoloPaise: 0, creditEarnedPaise: 0, campusPercentile: null,
};
const milestone = (over: Partial<Milestone>): Milestone => ({
  id: "m", kind: "biryani_15", title: "15th biryani this year", progress: 11, target: 15, rewardText: "15% off", unlockedAt: null, ...over,
});
const ids = (w: Wrapped, m: Milestone[] = []) => buildSlides(w, m).map((s) => s.id);

describe("Wrapped slides", () => {
  it("shows every good number, and the closest unfinished milestone", () => {
    const slides = buildSlides(full, [
      milestone({ kind: "streak_7", progress: 1, target: 7 }),
      milestone({}),
      milestone({ kind: "pass_10", progress: 10, target: 10, unlockedAt: "2026-12-15T20:30:00+05:30" }),
    ]);
    expect(slides.map((s) => s.id)).toEqual(["intro", "dish", "pass", "protein", "saved", "credit", "rank", "milestone", "share"]);
    expect(slides.find((s) => s.id === "milestone")?.big).toBe("4 to go");
    expect(slides.find((s) => s.id === "rank")?.big).toBe("Top 12%");
  });

  it("leaves out zeros and low ranks", () => {
    expect(ids({ ...full, passMeals: 0, savedVsSoloPaise: 0, campusPercentile: 0 })).toEqual(["intro", "dish", "protein", "credit", "share"]);
  });

  it("speaks for the campus when the student has no orders", () => {
    const slides = buildSlides({ ...full, campusFallback: true, campusPercentile: null }, [milestone({})]);
    expect(slides[0].label).toBe("Campus Wrapped");
    expect(slides.map((s) => s.id)).not.toContain("milestone");
  });

  it("keeps money and protein off the picture until they are switched on", () => {
    const labels = (money: boolean, protein: boolean) => shareCard(full, { money, protein }).facts.map((f) => f.label);
    expect(labels(false, false)).toEqual(["Pass meals", "On campus"]);
    expect(labels(false, true)).toContain("Protein (estimate)");
    expect(labels(true, false)).toEqual(["Pass meals", "On campus", "Saved by sharing (estimate)", "Credit back"]);
  });
});

describe("Wrapped screen", () => {
  let answer: Wrapped | null;
  let asked: string[];

  beforeEach(() => {
    answer = full;
    asked = [];
    search = "";
    push.mockClear();
    invalidateApiCache();
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLCanvasElement.prototype.getContext = () => null;
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      if (url === "/api/milestones") return Response.json({ ok: true, data: [] });
      if (!answer) return Response.json({ ok: false, error: { code: "INTERNAL", message: "Broken" } }, { status: 500 });
      return Response.json({ ok: true, data: answer });
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("moves with taps, arrow keys and swipes, and one swipe is one step", async () => {
    render(<WrappedScreen />);
    const story = await screen.findByRole("dialog", { name: "Food Wrapped" });
    expect(screen.getByRole("heading").textContent).toBe("Your December, on a plate");
    const next = () => screen.getByRole("button", { name: "Next slide" });
    fireEvent.click(next());
    expect(screen.getByRole("heading").textContent).toBe("Jain Chole");
    fireEvent.keyDown(story, { key: "ArrowLeft" });
    expect(screen.getByRole("heading").textContent).toBe("Your December, on a plate");

    fireEvent.pointerDown(next(), { clientX: 300 });
    fireEvent.pointerUp(next(), { clientX: 100 });
    fireEvent.click(next());
    expect(screen.getByRole("heading").textContent).toBe("Jain Chole");

    for (let i = 0; i < 12; i++) fireEvent.keyDown(story, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "Save image" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(push).toHaveBeenCalledWith("/me");
  });

  it("says so when the month is empty, and passes a valid month on", async () => {
    answer = { ...nothing, month: "2026-10", campusFallback: true };
    search = "month=2026-10";
    render(<WrappedScreen />);
    expect(await screen.findByText("Nothing for October yet")).toBeTruthy();
    expect(asked).toContain("/api/wrapped?month=2026-10");
  });

  it("ignores a broken month and offers a retry when loading fails", async () => {
    answer = null;
    search = "month=2026-99";
    render(<WrappedScreen />);
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(asked).toContain("/api/wrapped");
    answer = full;
    fireEvent.click(retry);
    expect(await screen.findByRole("dialog", { name: "Food Wrapped" })).toBeTruthy();
  });
});
