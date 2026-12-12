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
