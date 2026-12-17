import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReelScreen } from "@/components/reel/ReelScreen";
import { fileProblem, readText } from "@/components/reel/input";
import { ToastProvider } from "@/components/ui";
import type { ReelMatch } from "@/contracts/ai";
import { invalidateApiCache } from "@/lib/client/api";
import blurry from "../../../fixtures/ai/reel/matches/blurry.json";
import cafe from "../../../fixtures/ai/reel/matches/cafe-dine-in.json";
import farCity from "../../../fixtures/ai/reel/matches/far-city.json";
import notFood from "../../../fixtures/ai/reel/matches/not-food.json";
import recipe from "../../../fixtures/ai/reel/matches/recipe.json";
import sameVeg from "../../../fixtures/ai/reel/matches/same-restaurant-veg.json";
import same from "../../../fixtures/ai/reel/matches/same-restaurant.json";
import { mock } from "../swiggy/helpers";

let answer: unknown;
let asked: (Record<string, unknown> | FormData)[] = [];
let placed: unknown[] = [];

beforeEach(() => {
  asked = [];
  placed = [];
  const store = new Map([["persona", "kabir"]]);
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  invalidateApiCache();
  URL.createObjectURL = () => "blob:reel";
  URL.revokeObjectURL = () => {};
  const { gw } = mock("kabir");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const data = (d: unknown) => Response.json({ ok: true, data: d });
    if (url.startsWith("/demo-reels/")) return new Response(new Blob(["x"]));
    if (url === "/api/me") return Response.json({ ok: false, error: { code: "NOT_FOUND", message: "Not built" } }, { status: 404 });
    if (url === "/api/ai/reel") {
      asked.push(init.body instanceof FormData ? init.body : JSON.parse(String(init.body)));
      return answer instanceof Error ? Response.json({ ok: false, error: { code: "AI", message: answer.message } }, { status: 503 }) : data(answer);
    }
    const body = init.body ? JSON.parse(String(init.body)) : null;
    if (url === "/api/swiggy/cart") return data(init.method === "DELETE" ? await gw.flushCart() : await gw.updateCart(body.items));
    if (url === "/api/swiggy/payment-options") return data(await gw.getPaymentOptions());
    if (url === "/api/swiggy/instamart/cart") return data(await gw.instamartCart(body.items));
    if (url === "/api/swiggy/dineout/book") return data({ id: "b1", status: "CONFIRMED", isDemo: true, ...body });
    placed.push(body);
    return data(await gw.placeOrder(body));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(match: unknown) {
  answer = match;
  render(<ToastProvider><ReelScreen /></ToastProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Butter chicken" }));
  await waitFor(() => expect(screen.queryByText("Looking for your dish")).toBeNull());
  await waitFor(() => expect(asked).toHaveLength(1));
}

describe("/reel shows every outcome", () => {
  it("same_restaurant: from the reel to a demo order in three taps", async () => {
    await open(same);
    const dish = within(await screen.findByRole("group", { name: "Butter Chicken" }));
    expect(dish.getByText(/Non-veg · 4.3 ★ · 35 min/)).toBeInTheDocument();
    fireEvent.click(dish.getByRole("button", { name: "Order this" }));
    const place = await screen.findByRole("button", { name: /^Place order, ₹/ });
    await waitFor(() => expect(place).toBeEnabled());
    expect(placed).toHaveLength(0);
    fireEvent.click(place);
    expect(await screen.findByText("Demo order")).toBeInTheDocument();
    expect(placed).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Find another reel" }));
    expect(screen.getByText("Drop a reel screenshot")).toBeInTheDocument();
  });

  it("same_restaurant with a diet swap says what changed", async () => {
    await open(sameVeg);
    expect(await screen.findByText(sameVeg.dietNote)).toBeInTheDocument();
    expect(screen.getByText(/Nearest match/)).toBeInTheDocument();
  });

  it("a closed restaurant can't be ordered from, open ones can", async () => {
    const closed = structuredClone(same) as unknown as ReelMatch;
    closed.sameRestaurant!.restaurant.isOpen = false;
    await open({ ...closed, nearby: farCity.nearby });
    expect(await screen.findByRole("button", { name: "Closed now" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Order this" })).toHaveLength(farCity.nearby.length);
  });

  it("nearby_match: cheapest first, and the original goes to the Eatlist", async () => {
    await open(farCity);
    expect(await screen.findByText("Chandni Halwai Corner doesn't deliver here")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Order this" })).toHaveLength(3);
    expect(screen.getByText("Saved to your Eatlist for Delhi")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try another reel" }));
    const list = within(screen.getByRole("region", { name: "Your Eatlist" }));
    fireEvent.click(list.getByRole("button", { name: "Remove Chandni Halwai Corner" }));
    expect(screen.queryByText("Your Eatlist")).toBeNull();
  });

  it("nearby_match because of the diet doesn't claim that the place won't deliver", async () => {
    await open({ ...farCity, dietNote: "Butter Chicken isn't Jain, so we picked the closest Jain dish." });
    expect(await screen.findByText("The closest we found to Chole Bhature near you")).toBeInTheDocument();
    expect(screen.queryByText(/doesn't deliver here/)).toBeNull();
  });

  it("nearby_match with nothing nearby offers another search", async () => {
    await open({ ...farCity, nearby: [], saveToEatlist: null });
    expect(await screen.findByText("Nothing like Chole Bhature near you right now")).toBeInTheDocument();
    expect(screen.getByLabelText("Try another dish")).toBeInTheDocument();
  });

  it("dineout: three times, then an honest demo booking", async () => {
    await open(cafe);
    const times = within(await screen.findByRole("group", { name: "Time" })).getAllByRole("button");
    expect(times).toHaveLength(3);
    fireEvent.click(times[1]);
    fireEvent.click(screen.getByRole("button", { name: "Book a table for 2" }));
    expect(await screen.findByText("Table booked")).toBeInTheDocument();
    expect(screen.getByText(/The restaurant was not contacted/)).toBeInTheDocument();
  });

  it("recipe: ingredients with the total, then a basket that says nothing was ordered", async () => {
    await open(recipe);
    expect(await screen.findByText("Cook Paneer Bhurji yourself")).toBeInTheDocument();
    expect(screen.getByText("Malai Paneer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add all to my basket" }));
    expect(await screen.findByText("Your basket is ready")).toBeInTheDocument();
    expect(screen.getByText(/Nothing was ordered or charged/)).toBeInTheDocument();
  });

  it("unsure: a tapped guess searches for that dish", async () => {
    await open(blurry);
    const guess = blurry.guesses[0];
    answer = farCity;
    fireEvent.click(await screen.findByRole("button", { name: guess }));
    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toMatchObject({ dish: guess });
  });

  it("no_food: a friendly no and a search box", async () => {
    await open(notFood);
    expect(await screen.findByText("No food in this one")).toBeInTheDocument();
    expect(screen.getByLabelText("Search for a dish")).toBeInTheDocument();
  });

  it("an AI error can be tried again", async () => {
    await open(new Error("The AI is busy. Try again in a minute."));
    expect(await screen.findByRole("alert")).toHaveTextContent("The AI is busy");
    answer = same;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("group", { name: "Butter Chicken" })).toBeInTheDocument();
  });
});

describe("diet and healthier (D-028)", () => {
  const eats = () => within(screen.getByRole("group", { name: "What do you eat?" }));
  const on = () => eats().getAllByRole("button", { pressed: true }).map((b) => b.textContent);

  it("starts with the saved diet, and hides the meat picture from everyone else", async () => {
    render(<ToastProvider><ReelScreen /></ToastProvider>);
    expect(await screen.findByRole("button", { name: "Butter chicken" })).toBeInTheDocument();
    expect(on()).toEqual(["Non-veg"]);
    fireEvent.click(eats().getByRole("button", { name: "Jain" }));
    expect(on()).toEqual(["Jain"]);
    expect(screen.queryByRole("button", { name: "Butter chicken" })).toBeNull();
    expect(asked).toHaveLength(0);
  });

  it("searches again without the picture when the diet changes, and keeps it for the next reel", async () => {
    await open(same);
    await screen.findByRole("group", { name: "Butter Chicken" });
    answer = sameVeg;
    fireEvent.click(eats().getByRole("button", { name: "Veg" }));
    expect(screen.queryByRole("group", { name: "Butter Chicken" })).toBeNull(); // the old dish goes at once
    expect(await screen.findByRole("group", { name: "Paneer Butter Masala" })).toBeInTheDocument();
    expect(asked[1]).toEqual({ seen: same.seen, diet: "veg", healthier: false });
    fireEvent.click(screen.getByRole("button", { name: "Try another reel" }));
    expect(on()).toEqual(["Veg"]);
  });

  it("offers a better option, and never tells anyone to skip the dish", async () => {
    await open(same);
    const prompt = await screen.findByRole("button", { name: "Eating healthy? See a better option" });
    answer = { ...same, healthier: [{ ...same.sameRestaurant, item: { ...same.sameRestaurant.item, id: "g1", name: "Tandoori Chicken (Half)" }, why: "Cooked in a tandoor" }] };
    fireEvent.click(prompt);
    const better = within(await screen.findByRole("region", { name: "A better option for you" }));
    expect(better.getByText("Cooked in a tandoor")).toBeInTheDocument();
    expect(asked[1]).toMatchObject({ healthier: true });
    expect(screen.getByRole("group", { name: "Butter Chicken" })).toBeInTheDocument(); // still there to order
    expect(document.body.textContent).not.toMatch(/skip|avoid|unhealthy/i);
  });

  it("shows rough calories and macros for the portion", async () => {
    await open(same);
    const dish = within(await screen.findByRole("group", { name: "Butter Chicken" }));
    expect(dish.getByText("400–600")).toBeInTheDocument();
    expect(dish.getByText(/Our rough estimate for about 320 g/)).toBeInTheDocument();
  });

  it("shows dishes that do fit when nothing is close", async () => {
    await open({ ...farCity, nearby: [], saveToEatlist: null, alsoFits: [farCity.nearby[0]] });
    expect(await screen.findByText("Non-veg dishes near you:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Order this" })).toBeInTheDocument();
  });

  it("keeps the chips when the new search fails", async () => {
    await open(same);
    await screen.findByRole("group", { name: "Butter Chicken" });
    answer = new Error("Try again in a minute.");
    fireEvent.click(eats().getByRole("button", { name: "Jain" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in a minute.");
    expect(screen.queryByRole("group", { name: "Butter Chicken" })).toBeNull();
    expect(on()).toEqual(["Jain"]);
  });
});

describe("what can be sent", () => {
  it("accepts JPG, PNG and WebP up to 5 MB", () => {
    const MB = 1024 * 1024;
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(fileProblem({ type, size: 5 * MB })).toBeNull();
    expect(fileProblem({ type: "image/png", size: 5 * MB + 1 })).toMatch(/over 5 MB/);
    for (const type of ["image/heic", "application/pdf", ""]) expect(fileProblem({ type, size: 10 })).toMatch(/JPG, PNG or WebP/);
  });

  it("refuses a wrong file before anything is sent", () => {
    render(<ToastProvider><ReelScreen /></ToastProvider>);
    fireEvent.change(screen.getByLabelText(/Drop a reel screenshot/), { target: { files: [new File(["x"], "menu.pdf", { type: "application/pdf" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Use a JPG, PNG or WebP screenshot.");
    expect(asked).toHaveLength(0);
  });

  it("takes a pasted screenshot, with the saved diet", async () => {
    answer = same;
    render(<ToastProvider><ReelScreen /></ToastProvider>);
    await new Promise((r) => setTimeout(r)); // the profile loads
    const paste = new Event("paste") as Event & { clipboardData?: unknown };
    paste.clipboardData = { files: [new File(["x"], "shot.png", { type: "image/png" })] };
    fireEvent(window, paste);
    await screen.findByRole("group", { name: "Butter Chicken" });
    expect((asked[0] as FormData).get("image")).toBeInstanceOf(Blob);
    expect((asked[0] as FormData).get("diet")).toBe("nonveg");
  });

  it("tells links, captions and dish names apart", () => {
    expect(readText("butter chicken")).toEqual({ dish: "butter chicken" });
    expect(readText("Best vada pav in Dadar #mumbaifood")).toEqual({ caption: "Best vada pav in Dadar #mumbaifood" });
    expect(readText("https://instagram.com/reel/abc Momos @ Darjeeling")).toEqual({ link: "https://instagram.com/reel/abc", caption: "Momos @ Darjeeling" });
    expect(readText("https://instagram.com/reel/abc")).toEqual({ problem: expect.stringContaining("can't open reel links") });
    expect(readText(" ")).toEqual({ problem: expect.any(String) });
  });
});
