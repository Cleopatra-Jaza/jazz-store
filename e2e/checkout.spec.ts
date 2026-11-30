import { test, expect } from "@playwright/test";

test("empty checkout shows validation error", async ({ page }) => {
  await page.goto("/products");
  const firstProduct = page.locator("a[href^='/products/']").first();
  await firstProduct.click();
  const addBtn = page.getByRole("button", { name: /add to cart/i }).first();
  if (await addBtn.isVisible()) {
    await addBtn.click();
  }
  await page.goto("/checkout");
  const submit = page.getByRole("button", { name: /place order/i });
  await submit.click();
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
});

test("full order placement @db", async ({ page }) => {
  test.skip(!process.env.E2E_DB, "requires E2E_DB=1 and a live database");
  // Placeholder: full flow not automated in smoke suite.
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/checkout/);
});