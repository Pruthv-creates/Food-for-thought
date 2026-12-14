import { test, expect } from "@playwright/test";
test("T12 • Riya checks out, tracks a demo order", async ({
  page,
}) => {
  await page.goto("/checkout");
  await expect(
    page.getByRole("combobox", { name: "Demo persona" }),
  ).toHaveValue("riya");
  await expect(page.getByText("₹17.58")).toBeVisible();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("DEMO ORDER")).toBeVisible();
  const code = await page.locator(".otp").innerText();
  expect(code).toMatch(/^\d{4}$/);
});
