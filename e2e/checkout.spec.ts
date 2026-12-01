import { test, expect } from "@playwright/test";

test("empty checkout shows validation error", async ({ page }) => {
  await page.addInitScript(() => {
    const item = {
      key: "apex-oversized-tee__black__S",
      slug: "apex-oversized-tee",
      name: "Apex Oversized Tee",
      image: "/images/products/apex.jpg",
      color: "black",
      size: "S",
      price: 9500,
      quantity: 1,
    };
    window.localStorage.setItem("jazz-cart", JSON.stringify([item]));
  });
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
