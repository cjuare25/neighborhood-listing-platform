import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";

test("approved fictional listings load from the actual API", async ({ page }) => {
  const pending = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/lab5/properties",
  );
  await page.goto("/lab5");
  const response = await pending;
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.properties).toHaveLength(2);
  expect(body.properties.every(
    (property: { status: string }) => property.status === "approved",
  )).toBe(true);

  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("status")).toHaveText("2 properties available.");
  await expect(page.getByRole("heading", {
    level: 1, name: "Persistent property listings",
  })).toBeVisible();
});

test("loading is announced while the response is pending", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => { markStarted = resolve; });

  await page.route("**/api/lab5/properties", async (route) => {
    markStarted();
    await gate;
    await route.continue();
  });

  try {
    await page.goto("/lab5");
    await started;
    await expect(page.getByRole("status")).toHaveText("Loading approved listings…");
    await expect(page.getByRole("article")).toHaveCount(0);
    release();
    await expect(page.getByRole("article")).toHaveCount(2);
  } finally {
    release();
  }
});

test("empty results have an understandable state", async ({ page }) => {
  await page.route("**/api/lab5/properties", (route) => route.fulfill({
    json: { properties: [] },
  }));
  await page.goto("/lab5");
  await expect(page.getByRole("status")).toHaveText("0 properties available.");
  await expect(page.getByText(
    "No approved properties are available yet.", { exact: true },
  )).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("keyboard retry preserves focus and the document", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/lab5/properties", (route) => {
    attempts += 1;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { error: "Unavailable" } })
      : route.continue();
  });

  await page.goto("/lab5");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Listings could not be loaded.",
  );
  await page.locator("html").evaluate((element) => {
    element.setAttribute("data-lab5-retry", "same-document");
  });

  const reload = page.getByRole("button", {
    name: "Reload listings", exact: true,
  });
  await reload.focus();
  await reload.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(reload).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute(
    "data-lab5-retry", "same-document",
  );
});

test("invalid API data is rejected before rendering", async ({ page }) => {
  await page.route("**/api/lab5/properties", (route) => route.fulfill({
    json: { properties: [{ id: "invalid", address: "Invalid fixture" }] },
  }));
  await page.goto("/lab5");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByText("Invalid fixture", { exact: true })).toHaveCount(0);
});

test("page passes the selected automated accessibility checks", async ({ page }) => {
  await page.goto("/lab5");
  await expect(page.getByRole("article")).toHaveCount(2);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();

  await writeFile(
    "docs/evidence/lab5/axe.json",
    JSON.stringify(results, null, 2) + "\n",
  );
  expect(results.violations).toEqual([]);
});

test("listings reflow at 375 pixels without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/lab5");
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  )).toBe(true);

  await page.screenshot({
    path: "docs/evidence/lab5/ui-375px.png",
    fullPage: true,
  });
});
