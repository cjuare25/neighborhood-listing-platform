import { test, expect } from "@playwright/test";

test("result status stays mounted while a search is pending", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  const status = page.getByRole("status");
  await expect(status).toContainText("3 properties found.");
  await status.evaluate((element) => {
    element.setAttribute("data-status-sentinel", "original");
  });

  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => { markStarted = resolve; });

  await page.route(
    (url) => url.pathname === "/api/properties"
      && url.searchParams.get("city") === "Pasadena, CA",
    async (route) => {
      markStarted();
      await gate;
      await route.continue();
    },
  );

  try {
    await page.getByLabel("City", { exact: true }).selectOption("Pasadena, CA");
    await page.getByRole("button", {
      name: "Search properties", exact: true,
    }).click();

    await started;
    await expect(status).toBeAttached();
    await expect(status).not.toHaveAttribute("hidden");
    await expect(status).toHaveAttribute("aria-live", "polite");
    await expect(status).toHaveAttribute("aria-atomic", "true");
    await expect(status).toHaveText("");

    release();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(status).toContainText("1 property found.");
    await expect(status).toHaveAttribute("data-status-sentinel", "original");
  } finally {
    release();
  }
});

test("reaching the favorites limit updates an existing live region", async ({ page }) => {
  await page.addInitScript(() => {
    const ids = Array.from({ length: 999 }, (_, index) => index + 100);
    localStorage.setItem("neighborhood:favorites:v1", JSON.stringify(ids));
  });

  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  const message = "You have reached the limit of 1,000 saved properties.";
  const region = page.locator('p[aria-live="polite"]').filter({
    hasText: message,
  });

  await expect(page.getByText(message, { exact: true })).toHaveCount(0);
  await page.getByRole("button", {
    name: "Add 125 Maple Street to favorites", exact: true,
  }).click();

  await expect(region).toBeVisible();
  await expect(region).toHaveAttribute("aria-atomic", "true");
});
