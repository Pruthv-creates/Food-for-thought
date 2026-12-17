import { expect, test } from "@playwright/test";

// Replaced by demo-flow.spec.ts during integration (P3.9). Keeps the E2E setup honest from day one.
test("home page and health endpoint respond", async ({ page, request }) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBeTruthy();
  await page.goto("/");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("navigation", { name: "Primary student navigation" })).toBeVisible();
});
