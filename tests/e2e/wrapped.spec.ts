import fs from "node:fs";
import { expect, test } from "@playwright/test";

test("Food Wrapped plays, can be steered, and saves a picture without private numbers", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/me");
  await page.getByRole("link", { name: /Food Wrapped/ }).click();
  const story = page.getByRole("dialog", { name: "Food Wrapped" });
  await expect(story.getByRole("heading")).toContainText("on a plate");
  await expect(story.getByText("Your top dish")).toBeVisible({ timeout: 6_000 }); // moves on by itself

  await story.getByRole("button", { name: "Pause" }).click();
  await story.getByRole("button", { name: "Previous slide" }).click({ position: { x: 20, y: 400 } });
  await expect(story.getByRole("heading")).toContainText("on a plate");
  for (let i = 0; i < 10 && !(await story.getByRole("button", { name: "Save image" }).isVisible()); i++)
    await page.keyboard.press("ArrowRight");

  const card = story.getByRole("img", { name: /^Share card/ });
  await expect(card).not.toHaveAccessibleName(/Protein|Credit|Saved/);
  await story.getByLabel("Show protein").check();
  await expect(card).toHaveAccessibleName(/Protein/);
  const download = page.waitForEvent("download");
  await story.getByRole("button", { name: "Save image" }).click();
  const png = fs.readFileSync(await (await download).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  await expect(story.getByRole("status")).toHaveText("Image saved");

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/me$/);
  expect(errors).toEqual([]);
});
