import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";

const publication = JSON.parse(readFileSync(
  "content/lab7/approved/publications.json", "utf8",
))[0];
const copy = publication.text;
const disclosure = "Sponsored · Fictional classroom demonstration";

test("actual API serves only the reviewed publication and source facts", async ({ request }) => {
  const response = await request.get("/api/lab7/offer");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");

  const body = await response.json();
  expect(body.status).toBe("published");
  expect(body.offer.text).toBe(copy);
  expect(body.offer.approval.status).toBe("approved");
  expect(body.offer.sourceFacts).toEqual(publication.sourceFacts);
  expect(body.offer).not.toHaveProperty("approvedBy");
  expect(body.offer).not.toHaveProperty("sourceBriefSha256");

  await writeFile("docs/evidence/lab7/api-publication.json",
    JSON.stringify({
      testedAt: new Date().toISOString(),
      httpStatus: response.status(),
      response: body,
      passed: true,
    }, null, 2) + "\n");
});

test("API rejects content overrides and unapproved browser origins", async ({ request }) => {
  const override = await request.get("/api/lab7/offer?text=unreviewed");
  expect(override.status()).toBe(400);

  const origin = await request.get("/api/lab7/offer", {
    headers: { Origin: "https://unapproved.example" },
  });
  expect(origin.status()).toBe(403);
});

test("reviewed images retain 16:9 dimensions and visible attribution", async ({ page }) => {
  await page.goto("/lab7");
  await expect(page.getByText(copy, { exact: true })).toBeVisible();
  await expect(page.getByText(disclosure, { exact: true })).toBeVisible();
  await expect(page.locator("figure")).toHaveCount(2);

  for (const image of await page.locator("figure img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(
      (element: HTMLImageElement) => element.complete && element.naturalWidth > 0,
    )).toBe(true);
    const box = await image.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs(box!.width / box!.height - 16 / 9)).toBeLessThan(0.03);
    await expect(image).toHaveAttribute("width", "1280");
    await expect(image).toHaveAttribute("height", "720");
  }

  await expect(page.getByText(/House photograph by Shixart1985/)).toBeVisible();
  await expect(page.getByText(/Storefront photograph by Andy Li/)).toBeVisible();
  await expect(page.getByText(/no sponsorship or offer is implied/)).toBeVisible();
  await page.screenshot({
    path: "docs/evidence/lab7/demo.png", fullPage: true,
  });
});

test("delayed images keep their reserved layout space", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });

  await page.route(
    (url) => url.pathname === "/_next/image",
    async (route) => {
      await gate;
      await route.continue();
    },
  );

  try {
    await page.goto("/lab7", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    const frame = page.locator("figure").first().locator("div").first();
    const before = await frame.boundingBox();
    expect(before).not.toBeNull();
    expect(Math.abs(before!.width / before!.height - 16 / 9)).toBeLessThan(0.03);

    release();
    const image = page.locator("figure img").first();
    await expect.poll(() => image.evaluate(
      (element: HTMLImageElement) => element.complete && element.naturalWidth > 0,
    )).toBe(true);

    const after = await frame.boundingBox();
    expect(after!.height).toBeCloseTo(before!.height, 1);
    expect(after!.width).toBeCloseTo(before!.width, 1);
  } finally {
    release();
  }
});

test("missing images provide meaningful alternatives without collapsing", async ({ page }) => {
  await page.route(
    (url) => url.pathname === "/_next/image",
    (route) => route.abort(),
  );
  await page.goto("/lab7");

  const alternatives = page.getByRole("img", { name: /^Image unavailable\./ });
  await expect(alternatives).toHaveCount(2);
  for (const alternative of await alternatives.all()) {
    const box = await alternative.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs(box!.width / box!.height - 16 / 9)).toBeLessThan(0.03);
  }
  await expect(page.getByText(copy, { exact: true })).toBeVisible();
  await page.screenshot({
    path: "docs/evidence/lab7/missing-images.png", fullPage: true,
  });
});

test("delayed copy requests announce loading before displaying approved copy", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/lab7/offer", async (route) => {
    await gate;
    await route.continue();
  });

  try {
    await page.goto("/lab7");
    await expect(page.getByRole("status")).toHaveText("Loading approved copy…");
    await expect(page.getByText(copy, { exact: true })).toHaveCount(0);
    release();
    await expect(page.getByText(copy, { exact: true })).toBeVisible();
  } finally {
    release();
  }
});

test("the browser removes an offer at its exclusive end time", async ({ page }) => {
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.route("**/api/lab7/offer", (route) => route.fulfill({
    json: {
      status: "published",
      disclosure,
      offer: {
        id: publication.id,
        text: copy,
        sourceFacts: {
          ...publication.sourceFacts,
          endsAt: new Date(now + 30_000).toISOString(),
        },
        approval: {
          status: "approved",
          approvedAt: publication.approvedAt,
        },
      },
    },
  }));

  await page.goto("/lab7");
  await expect(page.getByText(copy, { exact: true })).toBeVisible();
  await page.clock.fastForward(30_001);
  await expect(page.getByText(copy, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("No approved offer displayed.");
});

test("selected automated accessibility checks pass", async ({ page }) => {
  await page.goto("/lab7");
  await expect(page.getByText(copy, { exact: true })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include("main")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();

  await writeFile("docs/evidence/lab7/axe.json", JSON.stringify({
    testedAt: new Date().toISOString(),
    scope: "/lab7 main; WCAG 2.1 A/AA automated checks",
    violations: results.violations,
    incomplete: results.incomplete,
    passedRuleCount: results.passes.length,
  }, null, 2) + "\n");
  expect(results.violations).toEqual([]);
});

test("the page reflows at 375 pixels without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/lab7");
  await expect(page.getByText(copy, { exact: true })).toBeVisible();

  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  )).toBe(true);
});
