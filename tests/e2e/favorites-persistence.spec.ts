import { test, expect } from "@playwright/test";

const key = "neighborhood:favorites:v1";
const addName = "Add 125 Maple Street to favorites";
const removeName = "Remove 125 Maple Street from favorites";

test("saving and removing favorites survive page reloads", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  await page.getByRole("button", { name: addName, exact: true }).click();
  await expect(page.getByRole("button", {
    name: removeName, exact: true,
  })).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(page.getByRole("button", {
    name: removeName, exact: true,
  })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: removeName, exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", {
    name: addName, exact: true,
  })).toHaveAttribute("aria-pressed", "false");
});

test("favorite changes synchronize between tabs", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  const second = await context.newPage();
  try {
    await second.goto("/");
    await expect(second.getByRole("article")).toHaveCount(3);

    await page.getByRole("button", { name: addName, exact: true }).click();
    await expect(second.getByRole("button", {
      name: removeName, exact: true,
    })).toHaveAttribute("aria-pressed", "true");

    await second.getByRole("button", { name: removeName, exact: true }).click();
    await expect(page.getByRole("button", {
      name: addName, exact: true,
    })).toHaveAttribute("aria-pressed", "false");
  } finally {
    await second.close();
  }
});

test("malformed stored favorites do not crash browsing", async ({ page }) => {
  await page.addInitScript((storageKey) => {
    localStorage.setItem(storageKey, "{broken");
  }, key);

  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByRole("button", { name: addName, exact: true }).click();

  const saved = await page.evaluate(
    (storageKey) => localStorage.getItem(storageKey),
    key,
  );
  expect(JSON.parse(saved!)).toEqual([1]);
});

for (const blocked of ["read", "write"] as const) {
  test(`favorites remain usable when storage ${blocked} is blocked`, async ({ page }) => {
    await page.addInitScript(({ storageKey, operation }) => {
      if (operation === "read") {
        const original = Storage.prototype.getItem;
        Object.defineProperty(Storage.prototype, "getItem", {
          configurable: true,
          value: function (this: Storage, name: string) {
            if (name === storageKey) {
              throw new DOMException("Blocked for testing.", "SecurityError");
            }
            return original.call(this, name);
          },
        });
      } else {
        const original = Storage.prototype.setItem;
        Object.defineProperty(Storage.prototype, "setItem", {
          configurable: true,
          value: function (this: Storage, name: string, value: string) {
            if (name === storageKey) {
              throw new DOMException("Blocked for testing.", "QuotaExceededError");
            }
            return original.call(this, name, value);
          },
        });
      }
    }, { storageKey: key, operation: blocked });

    await page.goto("/");
    await expect(page.getByRole("article")).toHaveCount(3);
    await page.getByRole("button", { name: addName, exact: true }).click();

    await expect(page.getByRole("button", {
      name: removeName, exact: true,
    })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(
      "Favorites work for this page session only because browser storage is unavailable.",
    )).toBeVisible();

    await page.getByRole("button", { name: removeName, exact: true }).click();
    await expect(page.getByRole("button", {
      name: addName, exact: true,
    })).toHaveAttribute("aria-pressed", "false");
  });
}
