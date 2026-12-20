const { chromium, expect } = require("@playwright/test");
const AxePackage = require("@axe-core/playwright");
const AxeBuilder = AxePackage.default ?? AxePackage;
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const BASE = "http://127.0.0.1:3003";
const ROOT = "docs/evidence/appsec-wcag";
const results = [];

async function save(name, value) {
  await writeFile(
    path.join(ROOT, name), JSON.stringify(value, null, 2) + "\n",
  );
}

async function loadHome(page) {
  const response = await page.goto(BASE + "/");
  expect(response.status()).toBe(200);
  await expect(page.getByRole("article")).toHaveCount(3);
}

async function componentAxe(page, name, rules) {
  let builder = new AxeBuilder({ page }).include("article");
  builder = rules
    ? builder.withRules(rules)
    : builder.withTags(["wcag2a", "wcag2aa", "wcag21aa"]);
  const report = await builder.analyze();
  await save(name, report);
  assert.equal(report.violations.length, 0, "Component axe violations found.");
  return {
    report: name,
    violation_count: report.violations.length,
    incomplete_rule_count: report.incomplete.length,
  };
}

async function tabToFavorite(page) {
  await loadHome(page);
  const favorite = page.getByRole("article").first().getByRole("button");
  await expect(favorite).toHaveCount(1);

  const before = await favorite.evaluate((element) => ({
    boxShadow: getComputedStyle(element).boxShadow,
    outlineStyle: getComputedStyle(element).outlineStyle,
  }));

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  expect(new URL(page.url()).hash).toBe("#main-content");

  let tabs = 0;
  while (
    !(await favorite.evaluate((element) => element === document.activeElement))
    && tabs < 40
  ) {
    await page.keyboard.press("Tab");
    tabs += 1;
  }
  await expect(favorite).toBeFocused();
  return { favorite, before, tabs };
}

async function main() {
  await mkdir(ROOT, { recursive: true });
  const browser = await chromium.launch();

  async function check(criterion, name, task) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    try {
      const details = await task(page, context);
      results.push({ criterion, name, passed: true, details });
      console.log("PASS:", criterion, name);
    } catch (error) {
      results.push({
        criterion, name, passed: false, error: error.message,
      });
      console.log("FAIL:", criterion, name, error.message);
    } finally {
      await context.close();
    }
  }

  try {
    await check("1.1.1", "Property images and failed-image alternatives",
      async (page, context) => {
        await loadHome(page);
        const images = page.locator("article img, article [role='img']");
        await expect(images).toHaveCount(3);
        const alternatives = [];
        for (const image of await images.all()) {
          const text = await image.getAttribute("alt")
            ?? await image.getAttribute("aria-label");
          assert.ok(text && text.trim().length > 0);
          alternatives.push(text);
        }
        const normal = await componentAxe(
          page, "image-alternatives-axe.json", ["image-alt", "role-img-alt"],
        );

        const broken = await context.newPage();
        await broken.route("**/*", (route) =>
          route.request().resourceType() === "image"
            ? route.abort()
            : route.continue(),
        );
        await loadHome(broken);
        const fallbacks = broken.locator("article [role='img']");
        await expect(fallbacks).toHaveCount(3);
        for (const fallback of await fallbacks.all()) {
          const label = await fallback.getAttribute("aria-label");
          assert.ok(label?.startsWith("Property photo unavailable."));
        }
        const failed = await componentAxe(
          broken, "image-fallback-axe.json", ["image-alt", "role-img-alt"],
        );
        await broken.screenshot({
          path: path.join(ROOT, "image-fallback.png"), fullPage: true,
        });
        return { alternatives, normal, failed };
      });

    await check("2.1.1", "Skip link, Tab navigation, and Space activation",
      async (page) => {
        const { favorite, tabs } = await tabToFavorite(page);
        await expect(favorite).toHaveAttribute("aria-pressed", "false");
        await page.keyboard.press("Space");
        await expect(favorite).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("Space");
        await expect(favorite).toHaveAttribute("aria-pressed", "false");
        return {
          tabs_after_skip_link: tabs,
          space_toggled_and_restored: true,
          axe: await componentAxe(page, "keyboard-component-axe.json"),
        };
      });

    await check("2.4.7", "Keyboard focus has a visible-style change",
      async (page) => {
        const { favorite, before } = await tabToFavorite(page);
        const focused = await favorite.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            focusVisible: element.matches(":focus-visible"),
            boxShadow: style.boxShadow,
            outlineStyle: style.outlineStyle,
            outlineWidth: style.outlineWidth,
          };
        });
        assert.equal(focused.focusVisible, true);
        const ringChanged = focused.boxShadow !== "none"
          && focused.boxShadow !== before.boxShadow;
        const outlineVisible = !["none", "hidden"].includes(focused.outlineStyle)
          && parseFloat(focused.outlineWidth) > 0;
        assert.ok(ringChanged || outlineVisible, "No focus-style change found.");
        await page.screenshot({
          path: path.join(ROOT, "keyboard-focus.png"), fullPage: true,
        });
        return {
          before, focused,
          axe: await componentAxe(page, "focus-component-axe.json"),
          limitation: "CSS and screenshot evidence do not prove every clipping or forced-colors scenario.",
        };
      });

    await check("4.1.2", "Favorite has an accessible name and pressed state",
      async (page) => {
        const { favorite } = await tabToFavorite(page);
        await expect(favorite).toHaveAccessibleName(/^Add .+ to favorites$/);
        await expect(favorite).toHaveAttribute("aria-pressed", "false");
        await expect(favorite.locator("span")).toHaveAttribute(
          "aria-hidden", "true",
        );
        await page.keyboard.press("Enter");
        await expect(favorite).toHaveAccessibleName(/^Remove .+ from favorites$/);
        await expect(favorite).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("Enter");
        await expect(favorite).toHaveAttribute("aria-pressed", "false");
        return {
          enter_toggled_and_restored: true,
          decorative_heart_hidden: true,
          axe: await componentAxe(page, "control-semantics-axe.json"),
        };
      });

    await save("interaction-summary.json", {
      tested_at_utc: new Date().toISOString(),
      browser_version: browser.version(),
      scope: "Local homepage PropertyCard controls and layout skip link",
      passed: results.length === 4 && results.every((result) => result.passed),
      results,
      limitation: "No screen-reader session or complete WCAG conformance assessment was performed.",
    });
  } finally {
    await browser.close();
  }

  if (results.some((result) => !result.passed)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
