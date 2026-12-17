import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const fixtures = JSON.parse(readFileSync(
  "docs/evidence/lab6/fixtures.json", "utf8",
));
const disclosure = "Sponsored · Demonstration sponsor";

function exactCard(page: import("@playwright/test").Page) {
  return page.getByRole("article").filter({
    has: page.getByRole("heading", {
      name: "Fictional exact ZIP property", exact: true,
    }),
  });
}

test("three actual API outcomes are visibly disclosed and explained", async ({ page }) => {
  await page.goto("/lab6");
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByText(disclosure, { exact: true })).toHaveCount(2);
  await expect(page.getByText("House message", { exact: true })).toBeVisible();
  await expect(page.getByText(
    "Eligible campaign for this property's exact ZIP.", { exact: true },
  )).toBeVisible();
  await expect(page.getByText(
    /Synthetic test distance: 1.5 miles/,
  )).toBeVisible();

  const links = page.getByRole("link", { name: "Visit demonstration partner" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("href", /^\/api\/lab6\/click\?receipt=/);
    await expect(link).toHaveAttribute("rel", "sponsored noopener noreferrer");
    await expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
  }
  await page.screenshot({
    path: "docs/evidence/lab6/demo.png", fullPage: true,
  });
});

test("pending responses have a mounted loading status", async ({ page }) => {
  let hold = false;
  let heldRequests = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });

  await page.route("**/api/lab6/match?*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("propertyId");
    if (hold && id === fixtures.exact.property_id) {
      heldRequests += 1;
      await gate;
    }
    await route.continue();
  });

  const response = await page.goto("/lab6");
  expect(response?.status()).toBe(200);

  const card = exactCard(page);
  const status = card.getByRole("status");
  await expect(card.getByText(disclosure, { exact: true })).toBeVisible();
  await expect(status).toHaveText("Sponsor loaded.");

  await status.evaluate((element) => {
    element.setAttribute("data-loading-test", "original-status");
  });

  try {
    hold = true;
    await card.getByRole("button", { name: "Refresh sponsor" }).click();
    await expect.poll(() => heldRequests).toBe(1);
    await expect(status).toHaveText("Loading sponsor…");
    await expect(status).toHaveAttribute(
      "data-loading-test", "original-status",
    );
    await expect(card.getByRole("button")).toHaveAttribute(
      "aria-disabled", "true",
    );
  } finally {
    hold = false;
    release();
  }

  await expect(status).toHaveText("Sponsor loaded.");
  await expect(status).toHaveAttribute(
    "data-loading-test", "original-status",
  );
});

test("keyboard retry retains focus and the document", async ({ page }) => {
  let fail = true;
  await page.route("**/api/lab6/match?*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("propertyId");
    if (fail && id === fixtures.exact.property_id) {
      await route.fulfill({ status: 503, json: { error: "Synthetic outage" } });
    } else {
      await route.continue();
    }
  });

  await page.goto("/lab6");
  const card = exactCard(page);
  await expect(card.getByRole("alert")).toContainText("Sponsor could not be loaded.");
  await page.locator("html").evaluate((element) => {
    element.setAttribute("data-lab6-retry", "same-document");
  });
  const button = card.getByRole("button");
  await button.focus();
  fail = false;
  await button.press("Enter");
  await expect(card.getByText(disclosure, { exact: true })).toBeVisible();
  await expect(button).toBeFocused();
  await expect(card.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute(
    "data-lab6-retry", "same-document",
  );
});

test("an unsafe API link is rejected before rendering", async ({ page }) => {
  await page.route("**/api/lab6/match?*", (route) => route.fulfill({
    json: {
      propertyId: fixtures.exact.property_id,
      zipCode: "91101",
      demonstration: true,
      status: "matched",
      disclosure,
      sponsor: {
        id: fixtures.exact.sponsor_id,
        campaignId: fixtures.exact.campaign_id,
        name: "Fictional unsafe response",
        matchKind: "exact_zip",
        distanceMiles: 0,
        geographySource: "exact_zip",
        reason: "Synthetic contract test.",
      },
      receipt: "synthetic-test-receipt",
      clickUrl: "https://unapproved.example/",
    },
  }));

  await page.goto("/lab6");
  await expect(exactCard(page).getByRole("alert")).toBeVisible();
  await expect(page.getByRole("link", {
    name: "Visit demonstration partner",
  })).toHaveCount(0);
});

test("render acknowledgements send only the placement receipt", async ({ page }) => {
  const payloads: unknown[] = [];
  await page.route("**/api/lab6/impression", async (route) => {
    payloads.push(route.request().postDataJSON());
    await route.fulfill({ json: { recorded: true } });
  });

  await page.goto("/lab6");
  await expect.poll(() => payloads.length).toBeGreaterThanOrEqual(2);
  for (const payload of payloads) {
    expect(Object.keys(payload as object)).toEqual(["receipt"]);
    expect(typeof (payload as { receipt: unknown }).receipt).toBe("string");
  }
});

test("selected automated accessibility checks pass", async ({ page }) => {
  await page.goto("/lab6");
  await expect(page.getByText(disclosure, { exact: true })).toHaveCount(2);
  await expect(page.getByText("House message", { exact: true })).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  await writeFile(
    "docs/evidence/lab6/axe.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  expect(result.violations).toEqual([]);
});

test("the page reflows at 375 pixels without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/lab6");
  await expect(page.getByText(disclosure, { exact: true })).toHaveCount(2);
  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth
      <= document.documentElement.clientWidth,
  )).toBe(true);
});
