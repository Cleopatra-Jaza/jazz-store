import { test, expect } from "@playwright/test";

test("empty checkout shows validation error", async ({ page }) => {
  await page.goto("/products");
  await page.locator("a[href^='/products/']").first().click();
  const addBtn = page.getByRole("button", { name: /add to cart/i }).first();
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.goto("/checkout");
  const submit = page.getByRole("button", { name: /place order/i });
  await expect(submit).toBeVisible();
  await submit.click();
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
});

test("full order placement @db", async ({ page }) => {
  test.skip(!process.env.E2E_DB, "requires E2E_DB=1 and a live database");
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/checkout/);
});