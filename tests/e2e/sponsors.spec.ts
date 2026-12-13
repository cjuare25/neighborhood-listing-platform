import { sampleProperties } from "../../src/data/properties";
import { test, expect } from "@playwright/test";

const sponsor = {
  id: 42,
  name: "Example Test Partner",
  tier: "GOLD",
  destinationUrl: "https://example.com/test-partner",
  bannerUrl: "/assets/business-partner.jpg",
  bannerAlt: "Illustrative business storefront.",
  status: "APPROVED",
};

test("sponsor content comes from the API and retains demo disclosure", async ({ page }) => {
  await page.route("**/api/sponsors", (route) => route.fulfill({
    json: { sponsors: [sponsor] },
  }));

  await page.goto("/");
  const banner = page.getByRole("complementary", {
    name: sponsor.name,
    exact: true,
  });
  await expect(banner).toBeVisible();
  await expect(banner.getByText("Demonstration sponsor", {
    exact: true,
  })).toBeVisible();
  await expect(banner.getByRole("link")).toHaveCount(0);
});

test("empty sponsor results show an understandable empty state", async ({ page }) => {
  await page.route("**/api/sponsors", (route) => route.fulfill({
    json: { sponsors: [] },
  }));

  await page.goto("/");
  await expect(page.getByText(
    "No neighborhood partner is currently available.",
  )).toBeVisible();
  await expect(page.getByRole("complementary")).toHaveCount(0);
});

test("failed sponsor loading supports keyboard retry without a page reload", async ({ page }) => {
  let unavailable = true;
  await page.route("**/api/sponsors", (route) => route.fulfill(
    unavailable
      ? { status: 503, json: { error: "Controlled test outage." } }
      : { json: { sponsors: [sponsor] } },
  ));

  await page.goto("/");
  const alert = page.getByRole("main").getByRole("alert").filter({
    hasText: "Neighborhood partners could not be loaded.",
  });
  await expect(alert).toContainText(
    "Neighborhood partners could not be loaded.",
  );
  await expect(page.getByRole("article")).toHaveCount(3);

  await page.locator("html").evaluate((element) => {
    element.dataset.sponsorRetry = "same-document";
  });

  const retry = page.getByRole("button", {
    name: "Retry neighborhood partners",
    exact: true,
  });

  let reached = false;
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press("Tab");
    if (await retry.evaluate((element) => element === document.activeElement)) {
      reached = true;
      break;
    }
  }
  expect(reached).toBe(true);

  unavailable = false;
  await page.keyboard.press("Enter");

  await expect(page.getByRole("complementary", {
    name: sponsor.name,
    exact: true,
  })).toBeVisible();
  await expect(alert).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute(
    "data-sponsor-retry", "same-document",
  );
});

test("unsafe sponsor API data is rejected before rendering a link", async ({ page }) => {
  await page.route("**/api/sponsors", (route) => route.fulfill({
    json: {
      sponsors: [{ ...sponsor, destinationUrl: "javascript:alert(1)" }],
    },
  }));

  await page.goto("/");
  await expect(page.getByRole("main").getByRole("alert").filter({
    hasText: "Neighborhood partners could not be loaded.",
  })).toContainText(
    "Neighborhood partners could not be loaded.",
  );
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
});

// Isolate sponsor tests from unrelated catalog requests.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/properties*", (route) => route.fulfill({
    json: { properties: sampleProperties },
  }));
  await page.route("**/api/filters", (route) => route.fulfill({
    json: {
      filters: {
        cities: ["Long Beach, CA", "Los Angeles, CA", "Pasadena, CA"],
        minBedrooms: [0, 1, 2, 3, 4],
        propertyTypes: ["all", "single-family", "condo", "townhouse"],
      },
    },
  }));
});
