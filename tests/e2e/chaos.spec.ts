import { expect, test } from "@playwright/test";

test("broken property photos preserve layout, facts, and favorites", async ({
  page,
}) => {
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));

  await page.goto("/");

  const card = page.getByRole("article", {
    name: "125 Maple Street",
    exact: true,
  });
  const photo = card.getByRole("img", {
    name: "Illustrative single-story house with an orange tile roof.",
    exact: true,
  });

  await expect(photo).toBeVisible();
  await expect(photo).toHaveJSProperty("complete", true);
  expect(
    await photo.evaluate((image) => (image as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);

  const before = await photo.boundingBox();
  expect(before).not.toBeNull();

  let injectedFailures = 0;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const source = url.searchParams.get("url") ?? url.pathname;

    if (source === "/assets/property-listing.jpg") {
      injectedFailures += 1;
      await route.fulfill({
        status: 404,
        contentType: "text/plain",
        body: "Deliberately missing property photo",
      });
      return;
    }

    await route.continue();
  });

  await page.reload();

  const fallback = card.getByRole("img", {
    name: "Property photo unavailable. Illustrative single-story house with an orange tile roof.",
    exact: true,
  });

  await expect(fallback).toBeVisible();
  await expect(
    card.getByText("Property Photo Unavailable", { exact: true }),
  ).toBeVisible();
  await expect(card).toContainText("$725,000");

  const after = await fallback.boundingBox();
  expect(after).not.toBeNull();

  if (!before || !after) {
    throw new Error("Could not measure the image and fallback.");
  }

  expect(Math.abs(after.width - before.width)).toBeLessThan(1);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1);
  expect(Math.abs(after.width / after.height - 16 / 9)).toBeLessThan(0.02);

  await card
    .getByRole("button", { name: "Add 125 Maple Street to favorites" })
    .click();

  await expect(
    card.getByRole("button", {
      name: "Remove 125 Maple Street from favorites",
    }),
  ).toHaveAttribute("aria-pressed", "true");

  expect(injectedFailures).toBeGreaterThan(0);
  expect(crashes).toEqual([]);

  await page.unrouteAll({ behavior: "wait" });
  await page.reload();

  await expect(photo).toBeVisible();
  await expect(photo).toHaveJSProperty("complete", true);
  expect(
    await photo.evaluate((image) => (image as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  await expect(fallback).toHaveCount(0);
});

test("listing outage preserves controls and supports keyboard retry", async ({
  page,
}) => {
  let unavailable = true;
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));

  await page.route("**/api/properties", async (route) => {
    if (unavailable) {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Controlled outage" }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/");

  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Service Temporarily Unavailable",
  );
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Neighborhood Property Listings",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "City", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Minimum bedrooms" }),
  ).toBeVisible();

  await page.evaluate(() => {
    document.documentElement.dataset.chaosRecovery = "same-document";
  });

  const retry = page.getByRole("button", { name: "Retry Connection" });

  for (let step = 0; step < 20; step += 1) {
    await page.keyboard.press("Tab");
    if (await retry.evaluate((button) => button === document.activeElement)) {
      break;
    }
  }

  await expect(retry).toBeFocused();
  unavailable = false;
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("list", { name: "Property listings" }).getByRole("article"),
  ).toHaveCount(3);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute(
    "data-chaos-recovery",
    "same-document",
  );
  expect(crashes).toEqual([]);
});
