import { test, expect } from "@playwright/test";

test("a search link restores controls and requests server-filtered results", async ({ page }) => {
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/properties"
      && url.searchParams.get("city") === "Pasadena, CA"
      && url.searchParams.get("minBedrooms") === "2";
  });

  await page.goto("/?city=Pasadena%2C+CA&minBedrooms=2");
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.properties.map((item: { id: number }) => item.id)).toEqual([2]);

  await expect(page.getByLabel("City", { exact: true })).toHaveValue("Pasadena, CA");
  await expect(page.getByLabel("Minimum bedrooms", { exact: true })).toHaveValue("2");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "240 Oak Avenue" })).toBeVisible();
});

test("search history restores results and preserves favorite state", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByRole("button", {
    name: "Add 125 Maple Street to favorites", exact: true,
  }).click();

  await page.getByLabel("City", { exact: true }).selectOption("Pasadena, CA");
  await page.getByLabel("Minimum bedrooms", { exact: true }).selectOption("2");
  await page.getByRole("button", { name: "Search properties", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "240 Oak Avenue" })).toBeVisible();

  await page.getByLabel("City", { exact: true }).selectOption("Los Angeles, CA");
  await page.getByLabel("Minimum bedrooms", { exact: true }).selectOption("3");
  await page.getByRole("button", { name: "Search properties", exact: true }).click();
  await expect(page.getByRole("heading", { name: "125 Maple Street" })).toBeVisible();

  await page.goBack();
  await expect(page.getByLabel("City", { exact: true })).toHaveValue("Pasadena, CA");
  await expect(page.getByRole("heading", { name: "240 Oak Avenue" })).toBeVisible();

  await page.goForward();
  await expect(page.getByLabel("City", { exact: true })).toHaveValue("Los Angeles, CA");
  await expect(page.getByRole("button", {
    name: "Remove 125 Maple Street from favorites", exact: true,
  })).toHaveAttribute("aria-pressed", "true");
});

test("rapid filter changes produce one debounced search request", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/properties") requests.push(url.search);
  });

  await page.getByRole("form", { name: "Search properties" }).evaluate((form) => {
    const city = form.querySelector<HTMLSelectElement>('select[name="city"]')!;
    const bedrooms = form.querySelector<HTMLSelectElement>('select[name="minBedrooms"]')!;

    city.value = "Pasadena, CA";
    city.dispatchEvent(new Event("change", { bubbles: true }));
    city.value = "Long Beach, CA";
    city.dispatchEvent(new Event("change", { bubbles: true }));
    bedrooms.value = "4";
    bedrooms.dispatchEvent(new Event("change", { bubbles: true }));
  });

  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "380 Cedar Lane" })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(new URLSearchParams(requests[0]).get("city")).toBe("Long Beach, CA");
});

test("empty server results retain all city choices", async ({ page }) => {
  await page.goto("/?city=Pasadena%2C+CA&minBedrooms=4");
  await expect(page.getByRole("status")).toContainText("0 properties found");
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByLabel("City", { exact: true }).locator("option")).toHaveCount(4);
  await expect(page.getByText(
    "No properties match these filters. Try another city or a lower minimum bedroom count.",
  )).toBeVisible();
});

test("an invalid search link can be cleared without reloading", async ({ page }) => {
  await page.goto("/?minBedrooms=-1");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.locator("html").evaluate((element) => {
    element.dataset.searchRecovery = "same-document";
  });

  await page.getByRole("button", { name: "Clear search filters" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute(
    "data-search-recovery", "same-document",
  );
  expect(new URL(page.url()).search).toBe("");
});
