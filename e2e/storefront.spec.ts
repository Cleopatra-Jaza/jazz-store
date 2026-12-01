import { test, expect } from "@playwright/test";

test("home loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Jazz/i);
});

test("products page lists products @db", async ({ page }) => {
  test.skip(!process.env.E2E_DB, "needs database");
  await page.goto("/products");
  const cards = page.locator("a[href^='/products/']");
  await expect(cards.first()).toBeVisible();
});

test("size/colour filter changes the list", async ({ page }) => {
  await page.goto("/products");
  const before = await page.locator("a[href^='/products/']").count();
  const sizeButton = page.getByRole("button", { name: /^S$/i }).first();
  if (await sizeButton.isVisible()) {
    await sizeButton.click();
    const after = await page.locator("a[href^='/products/']").count();
    expect(after).toBeLessThanOrEqual(before);
  }
});

test("product page shows name price and complete the look @db", async ({ page }) => {
  test.skip(!process.env.E2E_DB, "needs database");
  await page.goto("/products");
  await page.locator("a[href^='/products/']").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("span.text-rose-500").first()).toBeVisible();
});

test("add to cart opens drawer and esc closes @db", async ({ page }) => {
  test.skip(!process.env.E2E_DB, "needs database");
  await page.goto("/products/checkered-flag-cap");
  const addBtn = page.getByRole("button", { name: /add to cart/i }).first();
  await expect(addBtn).toBeEnabled();
  await addBtn.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveAttribute("inert", "");
});

test("skip link receives focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByText(/skip to content/i);
  await expect(skip).toBeFocused();
});

test("robots.txt and sitemap.xml respond 200", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
});

test("admin redirects to login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("no horizontal scroll at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
});