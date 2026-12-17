import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The AI part in a real browser, on demo Swiggy and with recorded AI answers (AI_PROVIDER=stub), so it needs no key.
 * T9, T10, T12, T13, T14, T22 and T23 are the acceptance tests in PRD 12.1.
 */
const JAIN_DINNER = "₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe";
test.use({ actionTimeout: 15_000 });
const rupees = (text: string | null) => Number(/₹([\d,.]+)/.exec(text ?? "")![1].replace(/,/g, ""));

async function readRequest(page: Page) {
  await page.goto("/ask");
  await page.getByRole("button", { name: JAIN_DINNER }).click();
  const card = page.getByRole("region", { name: "Your order details" });
  await expect(card.getByLabel("People", { exact: true })).toHaveText("4");
  await expect(card.getByLabel("Total budget")).toHaveValue("500");
  await expect(card.getByRole("button", { name: "Jain", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByLabel("Deliver by")).toHaveValue("20:00");
  await card.getByLabel("Deliver by").fill(""); // the test must also pass after 8 PM
  return card;
}

test.beforeEach(async ({ request }) => {
  const status = await (await request.get("/api/swiggy/status")).json();
  expect(status.data.mode, "these tests place orders, so they only run on demo Swiggy").toBe("mock");
});

test("T9 and T12: a Hinglish sentence becomes a Jain cart in budget, then a demo order", async ({ page }) => {
  const card = await readRequest(page);
  await card.getByRole("button", { name: "Find food" }).click();

  const order = page.getByRole("region", { name: "Suggested order" });
  await expect(order).toBeVisible({ timeout: 20_000 });
  expect(rupees(await order.locator("dl").last().locator("dd").last().textContent())).toBeLessThanOrEqual(500);
  const dishes = order.locator("ul").first().getByRole("listitem");
  for (const dish of await dishes.all()) await expect(dish).toContainText("Jain");
  await expect(order.getByText("Who pays what")).toBeVisible();

  await order.getByRole("button", { name: "Review order" }).click();
  const sheet = page.getByRole("dialog", { name: "Check your order" });
  await expect(sheet.getByLabel("Deliver to")).toHaveValue("hostel_gate");
  await sheet.getByRole("button", { name: /^Place order/ }).click();
  const placed = page.getByRole("status", { name: "Order placed" });
  await expect(placed).toContainText("Demo order");
  await expect(placed).toContainText("No real order was sent to Swiggy");
});

test("T10: an impossible budget gets an honest no and a way forward", async ({ page }) => {
  const card = await readRequest(page);
  await card.getByLabel("Total budget").fill("100");
  await card.getByRole("button", { name: "Find food" }).click();

  const answer = page.getByRole("region", { name: "No order yet" });
  await expect(answer).toContainText("₹100 can't cover 4 full meals", { timeout: 20_000 }); // it prices several carts first
  await expect(answer).toContainText("Cheapest for everyone");
  await answer.getByRole("button", { name: /^Raise the budget to/ }).click();
  await expect(page.getByRole("region", { name: "Suggested order" })).toBeVisible({ timeout: 20_000 });
});

test("T13 and T14: a reel from campus and a reel from Delhi", async ({ request }) => {
  const send = async (file: string) => {
    const image = { name: file, mimeType: "image/jpeg", buffer: fs.readFileSync(`public/demo-reels/${file}`) };
    const res = await request.post("/api/ai/reel", { headers: { "x-persona": "kabir" }, multipart: { image } });
    return (await res.json()).data;
  };
  expect(await send("same-restaurant.jpg")).toMatchObject({ outcome: "same_restaurant", sameRestaurant: { item: { name: "Butter Chicken" } } });
  expect(await send("delhi-chole-bhature.jpg")).toMatchObject({ outcome: "nearby_match", saveToEatlist: { city: "Delhi" } });
});

test("T22: the scorecard meets both targets", async ({ page }) => {
  await page.goto("/evals");
  await expect(page.getByRole("heading", { name: "How reliable is our AI?" })).toBeVisible();
  await expect(page.getByText("Invented dishes")).toBeVisible();
  await expect(page.getByLabel("Target met")).toHaveCount(2);
  await expect(page.getByText(/Paneer Protein Bowl/)).toBeVisible();
});
