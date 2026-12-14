import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

test("source edits refresh the UI without losing page or favorite state", async ({
  page,
}) => {
  const branch = execFileSync(
    "git", ["branch", "--show-current"], { encoding: "utf8" },
  ).trim();
  expect(branch).toBe("lab/technical-implementation");

  const sourcePath = resolve("src/components/SearchFilters.tsx");
  const original = readFileSync(sourcePath, "utf8");
  const lines = original.split("\n");
  const matches = lines
    .map((line, index) => line.trim() === "Search properties" ? index : -1)
    .filter((index) => index >= 0);
  expect(matches).toHaveLength(1);

  const compose = [
    "compose", "--env-file", ".env.development.local",
    "ps", "--quiet", "app",
  ];
  const containerBefore = execFileSync(
    "docker", compose, { encoding: "utf8" },
  ).trim();
  expect(containerBefore).not.toBe("");

  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);

  await page.getByRole("button", {
    name: "Add 125 Maple Street to favorites",
    exact: true,
  }).click();

  await page.locator("html").evaluate((element) => {
    element.dataset.hotReloadSentinel = "same-document";
  });

  const marker = "Search properties — Hot reload verified";
  lines[matches[0]] = lines[matches[0]].replace("Search properties", marker);

  try {
    writeFileSync(sourcePath, lines.join("\n"));

    await expect(page.getByRole("button", {
      name: marker,
      exact: true,
    })).toBeVisible();

    await expect(page.locator("html")).toHaveAttribute(
      "data-hot-reload-sentinel", "same-document",
    );

    await expect(page.getByRole("button", {
      name: "Remove 125 Maple Street from favorites",
      exact: true,
    })).toHaveAttribute("aria-pressed", "true");
  } finally {
    writeFileSync(sourcePath, original);
  }

  await expect(page.getByRole("button", {
    name: "Search properties",
    exact: true,
  })).toBeVisible();

  const containerAfter = execFileSync(
    "docker", compose, { encoding: "utf8" },
  ).trim();
  expect(containerAfter).toBe(containerBefore);
  expect(readFileSync(sourcePath, "utf8")).toBe(original);

  mkdirSync("docs/evidence/technical", { recursive: true });
  writeFileSync("docs/evidence/technical/hot-reload.json", JSON.stringify({
    tested_at_utc: new Date().toISOString(),
    passed: true,
    scope: "Development Docker stack on loopback port 3001",
    source_edit_updated_open_page: true,
    document_preserved: true,
    favorite_state_preserved: true,
    container_unchanged: true,
    source_restored: true,
  }, null, 2) + "\n");
});
