import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskScreen } from "@/components/ai/AskScreen";
import { parseConstraints } from "@/lib/ai/concierge/parse";
import { stubClient } from "@/lib/ai/providers/stub";
import { planConcierge } from "@/lib/ai/concierge/plan";
import { campus } from "@/lib/swiggy/mock/fixtures";
import { T0, mock } from "../swiggy/helpers";

let requests: { message: string; history: { role: string; text: string }[] }[] = [];
let failNext = false;
let placed: unknown[] = [];

beforeEach(() => {
  requests = [];
  placed = [];
  failNext = false;
  const { gw } = mock();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.stubGlobal("localStorage", { getItem: () => null });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const data = (d: unknown) => Response.json({ ok: true, data: d });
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
    return Response.json({ ok: true, data: await parseConstraints({ message, history: [] }, { client: stubClient(), now: Date.parse("2026-12-15T10:00:00+05:30") }) });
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
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the concierge/);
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
