import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskScreen } from "@/components/ai/AskScreen";
import { parseConstraints } from "@/lib/ai/concierge/parse";
import { stubClient } from "@/lib/ai/providers/stub";
import { planConcierge } from "@/lib/ai/concierge/plan";
import { ApiError } from "@/lib/api/respond";
import { invalidateApiCache } from "@/lib/client/api";
import { campus } from "@/lib/swiggy/mock/fixtures";
import notOrders from "../../../fixtures/ai/parse/not-orders.json";
import { T0, mock } from "../swiggy/helpers";

let requests: { message: string; history: { role: string; text: string }[] }[] = [];
let failNext = false;
let placed: unknown[] = [];
let persona = "riya";

/** Stands in for the browser's speech recogniser. The test decides what it hears and when it ends. */
class FakeRecogniser {
  static last: FakeRecogniser;
  lang = "";
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecogniser.last = this;
  }
  start() {}
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.(); // real browsers also send a late end
  }
  hear(text: string) {
    act(() => this.onresult?.({ results: [[{ transcript: text }]] }));
  }
  end(error?: string) {
    act(() => {
      if (error) this.onerror?.({ error });
      this.onend?.();
    });
  }
}

beforeEach(() => {
  requests = [];
  placed = [];
  failNext = false;
  persona = "riya";
  invalidateApiCache();
  const { gw } = mock();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "persona" ? persona : null), setItem: () => {} });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const data = (d: unknown) => Response.json({ ok: true, data: d });
    if (url === "/api/me") return Response.json({ ok: false, error: { code: "NOT_FOUND", message: "Not built" } }, { status: 404 }); // the client then uses its demo profile
    const body = init.body ? JSON.parse(String(init.body)) : null;
    if (url.endsWith("/plan")) return data(await planConcierge(body, { gw, at: campus(), client: stubClient(), now: T0 }));
    if (url.endsWith("/payment-options")) return data(await gw.getPaymentOptions());
    if (url.endsWith("/orders")) {
      placed.push(body);
      return data(await gw.placeOrder(body));
    }
    requests.push(body);
    if (failNext) {
      failNext = false;
      throw new TypeError("Failed to fetch");
    }
    const message = body.message === "make it 6" ? "₹150 per head, 6 of us, veg lunch" : body.message;
    try {
      return data(await parseConstraints({ message, history: [] }, { client: stubClient(), now: Date.parse("2026-12-15T10:00:00+05:30") }));
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      return Response.json({ ok: false, error: { code: e.code, message: e.message } }, { status: e.status });
    }
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const type = (text: string) => {
  fireEvent.change(screen.getByLabelText("Your request"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
};

describe("/ask", () => {
  it("turns the example into an editable card", async () => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: /high-protein Jain dinner/ }));
    expect(await screen.findByLabelText("Total budget")).toHaveValue("500");
    expect(screen.getByRole("button", { name: "Jain" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Deliver by")).toHaveValue("20:00");
    expect(screen.getByLabelText("Deliver to")).toHaveValue("hostel_gate");
    expect(screen.getByText(/Budget includes delivery, platform fee and taxes/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "More people" }));
    expect(screen.getByRole("status", { name: "People" })).toHaveTextContent("5");
    fireEvent.click(screen.getByRole("button", { name: "Veg" }));
    expect(screen.getByRole("button", { name: "Veg" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(screen.getByLabelText("Total budget"), { target: { value: "" } });
    expect(screen.getByRole("button", { name: "Find food" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Total budget"), { target: { value: "650" } });
    expect(screen.getByRole("button", { name: "Find food" })).toBeEnabled();
    expect(requests).toHaveLength(1); // edits never call the AI
  });

  it("gives pasted code no order card, and forgets it when a real request follows (D-034)", async () => {
    render(<AskScreen />);
    const code = notOrders.messages[1];
    type(code);
    expect(await screen.findByRole("alert")).toHaveTextContent("That doesn't look like a food order");
    expect(screen.queryByLabelText("Total budget")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull(); // the same text gives the same answer

    type("Jain dinner for 4 at the hostel gate");
    expect(await screen.findByLabelText("Total budget")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    type("asdfgh qwerty zxcv");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Total budget")).toBeInTheDocument(); // the order so far stays
    type("make it 6");
    await waitFor(() => expect(requests).toHaveLength(4));
    expect(requests[3].history.map((h) => h.text)).not.toContain(code);
    expect(requests[3].history.map((h) => h.text)).not.toContain("asdfgh qwerty zxcv");
  });

  it("asks the missing question as three chips and answers it without another request", async () => {
    render(<AskScreen />);
    type("Jain dinner for 4 at the hostel gate");
    fireEvent.click(await screen.findByRole("button", { name: "₹800" }));
    expect(screen.getByLabelText("Total budget")).toHaveValue("800");
    expect(screen.queryByText(/What is the total budget/)).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("offers a retry when the request fails, and sends edits with the next message", async () => {
    failNext = true;
    render(<AskScreen />);
    type("Jain dinner for 4 at the hostel gate");
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't connect/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.click(await screen.findByRole("button", { name: "₹800" }));
    type("make it 6");
    await screen.findByText(/₹150 per person/);
    expect(requests.at(-1)!.history.at(-1)).toMatchObject({ role: "assistant", text: expect.stringContaining("budget: ₹800 total") });
  });

  it("plans, swaps, splits by dish and orders only after Place order is tapped", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: /high-protein Jain dinner/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Find food" }));
    const order = within(await screen.findByRole("region", { name: "Suggested order" }));
    expect(order.getAllByText("Jain").length).toBeGreaterThan(0);
    expect(order.getByText("You")).toBeInTheDocument();
    expect(order.getByText("Person 4")).toBeInTheDocument();
    fireEvent.click(order.getByRole("button", { name: "By dish" }));
    expect(order.getByRole("button", { name: "By dish" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(order.getAllByRole("button", { name: /^Swap / })[0]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Review order" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Review order" }));
    const place = await screen.findByRole("button", { name: /^Place order, ₹/ });
    await waitFor(() => expect(place).toBeEnabled());
    expect(screen.getByRole("dialog", { name: "Check your order" })).toHaveTextContent("Hostel gate");
    expect(placed).toHaveLength(0);
    fireEvent.click(place);
    expect(await screen.findByText("Demo order")).toBeInTheDocument();
    expect(placed).toEqual([{ confirmToken: expect.stringMatching(/^ct_/), paymentMethodId: "upi" }]);
  });

  it("says so when a dish has no alternative left", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: /high-protein Jain dinner/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Find food" }));
    await screen.findByRole("region", { name: "Suggested order" });
    for (let i = 0; i < 15 && !screen.queryByText("No other option fits"); i++) {
      fireEvent.click(screen.getAllByRole("button", { name: /^Swap / })[0]);
      await waitFor(() => expect(screen.queryByText("Swapping")).toBeNull());
    }
    expect(screen.getAllByText("No other option fits").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Review order" })).toBeEnabled();
  });

  it("offers a bigger budget when the first one is impossible", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: /high-protein Jain dinner/ }));
    fireEvent.change(await screen.findByLabelText("Total budget"), { target: { value: "200" } });
    fireEvent.click(screen.getByRole("button", { name: "Find food" }));
    expect(await screen.findByText(/^₹200 can't cover 4 full meals/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review order" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Raise the budget to/ }));
    expect(await screen.findByRole("button", { name: "Review order" })).toBeInTheDocument();
  });
});

const NO_DIET = "dinner for 4 under ₹600"; // not in the recorded answers, so it is answered below
const answerWith = (patch: object) => {
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!url.endsWith("/parse")) return real(url, init);
    const card = { people: 4, budgetTotalPaise: 60000, budgetPerPersonPaise: null, budgetIncludesFees: true, diet: [], proteinPreference: "normal", allergies: [], deliverBy: null, deliverTo: "hostel_gate", cuisineHints: [], missing: ["diet", "deliverBy"], ...patch };
    return Response.json({ ok: true, data: card });
  });
};
const diet = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true";

describe("the saved diet", () => {
  it("is used when the student names none, and the card says where it comes from", async () => {
    persona = "meera";
    answerWith({});
    render(<AskScreen />);
    type(NO_DIET);
    expect(await screen.findByText("Jain comes from your profile. Change it if this order is different.")).toBeInTheDocument();
    expect(diet("Jain")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Veg" }));
    expect(screen.queryByText(/comes from your profile/)).toBeNull();
  });

  it("never beats what the student said", async () => {
    persona = "meera";
    answerWith({ diet: ["veg"] });
    render(<AskScreen />);
    type(NO_DIET);
    await screen.findByLabelText("Total budget");
    expect([diet("Veg"), diet("Jain")]).toEqual([true, false]);
  });

  it("points out a craving that goes against it", async () => {
    persona = "meera";
    answerWith({ cuisineHints: ["butter chicken"] });
    render(<AskScreen />);
    type(NO_DIET);
    expect(await screen.findByText(/Your profile says Jain, but you asked for butter chicken/)).toBeInTheDocument();
    expect(diet("Jain")).toBe(false);
  });

  it("non-veg counts once the order turns out to be for one", async () => {
    persona = "kabir";
    answerWith({ people: null, missing: ["people", "diet"], clarifyingQuestion: { text: "How many people is this for? (up to 40)", options: ["Just me", "2 people", "4 people"] } });
    render(<AskScreen />);
    type("dinner under ₹300");
    fireEvent.click(await screen.findByRole("button", { name: "Just me" }));
    expect(diet("Non-veg")).toBe(true);
  });
});

describe("speaking instead of typing", () => {
  const JAIN = "₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe";
  beforeEach(() => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecogniser);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("shows no mic in a browser that can't listen", () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<AskScreen />);
    expect(screen.queryByRole("button", { name: /speak/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("goes from speech to a cart without a tap, but never orders by itself", async () => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: /Tap and speak/ }));
    expect(FakeRecogniser.last.lang).toBe("hi-IN");
    FakeRecogniser.last.hear("₹500 mein 4 logon");
    expect(screen.getByText("₹500 mein 4 logon")).toBeInTheDocument();
    expect(requests).toHaveLength(0); // still talking
    FakeRecogniser.last.hear(JAIN);
    FakeRecogniser.last.end();
    expect(await screen.findByRole("region", { name: "Suggested order" })).toBeInTheDocument();
    expect(requests).toEqual([{ message: JAIN, history: [] }]);
    expect(placed).toHaveLength(0);
  });

  it("asks when something is missing instead of searching", async () => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    FakeRecogniser.last.hear("Jain dinner for 4 at the hostel gate");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByText(/What is the total budget/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Suggested order" })).toBeNull();
  });

  it("sends nothing after Cancel", () => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    FakeRecogniser.last.hear(JAIN);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Your request")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(requests).toHaveLength(0);
  });

  it("starts listening again when the language changes", () => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    const first = FakeRecogniser.last;
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(FakeRecogniser.last).not.toBe(first);
    expect(FakeRecogniser.last.lang).toBe("en-IN");
    expect(screen.getByRole("region", { name: "Listening" })).toBeInTheDocument();
  });

  it.each([["not-allowed", /microphone is blocked/], ["no-speech", /didn't hear anything/], [undefined, /didn't hear anything/]])("explains %s and lets them type", (error, text) => {
    render(<AskScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    FakeRecogniser.last.end(error);
    expect(screen.getByRole("alert")).toHaveTextContent(text);
    expect(screen.getByLabelText("Your request")).toBeInTheDocument();
  });
});
