import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskScreen } from "@/components/ai/AskScreen";
import { parseConstraints } from "@/lib/ai/concierge/parse";
import { stubClient } from "@/lib/ai/providers/stub";

let requests: { message: string; history: { role: string; text: string }[] }[] = [];
let failNext = false;

beforeEach(() => {
  requests = [];
  failNext = false;
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.stubGlobal("localStorage", { getItem: () => null });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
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
    fireEvent.click(screen.getByRole("button", { name: "Find food" }));
    expect(screen.getByText(/Your details are set/)).toBeInTheDocument();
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
});
