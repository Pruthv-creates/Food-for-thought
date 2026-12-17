import { test, expect, type Page } from "@playwright/test";

async function switchPersona(page: Page, name: string) {
  await page.getByRole("button", { name: /^Switch persona/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp("^" + name) })
    .click();
  await expect(
    page.getByRole("button", { name: "Switch persona, current " + name }),
  ).toBeVisible();
}

test("T12, T17 • Riya checks out, tracks a demo order and collects her bag", async ({
  page,
}) => {
  await page.goto("/checkout");
  await expect(
    page.getByRole("button", { name: "Switch persona, current Riya" }),
  ).toBeVisible();
  // One bottom nav, the shell's.
  await expect(page.getByRole("navigation")).toHaveCount(2);
  await expect(page.getByText("₹17.58")).toBeVisible();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("DEMO ORDER")).toBeVisible();
  const code = await page.locator(".otp").innerText();
  expect(code).toMatch(/^\d{4}$/);
  await page.getByText("View pickup shelf").click();
  const input = page.getByPlaceholder("Enter OTP");
  await input.fill(code === "0000" ? "0001" : "0000");
  await page.getByRole("button", { name: "Collect bag" }).click();
  await expect(page.getByText("wrong otp")).toBeVisible();
  await input.fill(code);
  await page.getByRole("button", { name: "Collect bag" }).click();
  await expect(page.getByText("✓ Collected")).toBeVisible();
});
test("T15 • a past window offers a valid replacement without emptying the cart", async ({
  page,
  request,
}) => {
  const date = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const { data } = await (
    await request.get("/api/windows?date=" + date)
  ).json();
  await page.addInitScript(() => {
    localStorage.persona = "meera";
  });
  await page.goto("/checkout?windowId=" + data[0].id);
  await expect(page.getByText("Window fee")).toBeVisible();
  await page.getByRole("button", { name: "Place order" }).click();
  await page.getByRole("link", { name: /Choose next window/ }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Waiting for rider run")).toBeVisible();
});
test("T20 • verified headcount changes the dinner tier at check-in", async ({
  page,
}) => {
  await page.goto("/squad/new");
  await page.getByRole("button", { name: /7:00/ }).first().click();
  await page.getByRole("button", { name: "Create squad" }).click();
  await page.getByText("Fill demo squad").click();
  await expect(page.getByRole("heading", { name: "15% off" })).toBeVisible();
  await page.getByText("Book • ₹100 each").click();
  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(5).uncheck();
  await checkboxes.nth(4).uncheck();
  await page.getByText("We've arrived").click();
  await expect(page.getByRole("heading", { name: "10% off" })).toBeVisible();
  await page.getByText("Calculate shares").click();
  await page.getByRole("button", { name: "Pay", exact: true }).click();
  for (let i = 0; i < 3; i++)
    await page.getByRole("button", { name: "Cover" }).first().click();
  await expect(page.getByText(/Social • settled/)).toBeVisible();
});
test("T19 • failed payment keeps the pool open for a second attempt", async ({
  page,
}) => {
  await page.goto("/pool");
  await page.getByRole("button", { name: /Start 15/ }).click();
  await expect(page.getByRole("button", { name: "Leave" })).toBeVisible();
  await switchPersona(page, "Meera");
  await page.getByLabel("Simulate payment failure").check();
  await page.getByRole("button", { name: "Pay & join" }).click();
  await expect(page.getByText(/payment failed/i)).toBeVisible();
  await page.getByLabel("Simulate payment failure").uncheck();
  await page.getByRole("button", { name: "Pay & join" }).click();
  await expect(page.getByRole("button", { name: "Leave" })).toBeVisible();
  await switchPersona(page, "Riya");
  await page.getByRole("button", { name: "Close pool" }).click();
  await expect(page.getByRole("link", { name: /Collect bag/ })).toBeVisible();
});
test("A student tracks their bag through a 12-order ops run and collects it", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    localStorage.persona = "kabir";
  });
  await page.goto("/windows");
  await page
    .getByRole("link", { name: "Order into this window" })
    .first()
    .click();
  await expect(page.getByText("Window fee")).toBeVisible();
  const windowId = new URL(page.url()).searchParams.get("windowId");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Waiting for rider run")).toBeVisible();
  const trackingUrl = page.url();
  await page.getByRole("link", { name: "Rider runs" }).click();
  await page.getByTestId("fill-" + windowId).click();
  const run = page
    .locator("section")
    .filter({ hasText: "offered • 12 bags" })
    .first();
  await run.getByRole("button", { name: /Auto/ }).click();
  await expect(page.getByText("dropped • 12 bags").first()).toBeVisible({
    timeout: 27000,
  });
  await page.getByRole("link", { name: "Checkout" }).click();
  await page.getByRole("link", { name: "Track latest order" }).click();
  await expect(page).toHaveURL(trackingUrl);
  const code = await page.locator(".otp:visible").innerText();
  await page.getByRole("link", { name: "View pickup shelf" }).click();
  await expect(page.getByRole("heading", { name: "This order" })).toBeVisible();
  await page.getByPlaceholder("Enter OTP").fill(code);
  await page.getByRole("button", { name: "Collect bag" }).click();
  await expect(page.getByText("✓ Collected")).toBeVisible();
  await page.goto(trackingUrl);
  await expect(
    page.getByText("Pickup complete", { exact: false }),
  ).toBeVisible();
});

test("Six-person item split shows refunds, covered shares and a reopenable receipt", async ({
  page,
}) => {
  await page.goto("/squad/new?restaurant=Olive%20Bistro");
  await page.getByRole("button", { name: /7:00/ }).first().click();
  await page.getByRole("button", { name: "Create squad" }).click();
  await page.getByText("Fill demo squad").click();
  await expect(page.getByRole("heading", { name: "15% off" })).toBeVisible();
  await page.getByText("Book • ₹100 each").click();
  await page.getByText("We've arrived").click();
  await page.getByLabel("Split mode").selectOption("item");
  await page.getByLabel(/Riya R.*Food/).fill("50");
  await page.getByLabel(/Kabir S.*Alcohol/).fill("100");
  await page.getByText("Calculate shares").click();
  await expect(page.getByText("₹57.50", { exact: true })).toBeVisible();
  await expect(page.getByText("₹1,300", { exact: true })).toBeVisible();
  for (let i = 0; i < 5; i++)
    await page.getByRole("button", { name: "Cover" }).first().click();
  await expect(page.getByText("Bill settled")).toBeVisible();
  const url = page.url();
  await page.goto("/squad/new");
  await page
    .getByRole("link", { name: /Olive Bistro.*settled/ })
    .first()
    .click();
  await expect(page).toHaveURL(url);
  await page.getByText("Payment requests (5)").click();
  await expect(page.getByText("Covered by host")).toHaveCount(5);
});
test("Restaurant cancellation shows the deposit refund and three alternatives", async ({
  page,
}) => {
  await page.goto("/squad/new?restaurant=Social");
  await page.getByRole("button", { name: /7:00/ }).first().click();
  await page.getByRole("button", { name: "Create squad" }).click();
  await page.getByText("Book • ₹100 each").click();
  await page.getByText("Restaurant cancels").click();
  await expect(page.getByText("Deposit refund • demo")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Olive Bistro|Farzi Cafe|Cafe Noir/ }),
  ).toHaveCount(3);
  await page.getByRole("link", { name: "Farzi Cafe" }).click();
  await expect(page.getByLabel("Restaurant")).toHaveValue("Farzi Cafe");
});
