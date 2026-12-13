import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";

const target = process.argv[2] ?? "http://client:8080";
assert.equal(new URL(target).hostname, "client");

const paths = JSON.parse(
  readFileSync("/opt/audit-browsers/paths.json", "utf8"),
);

function metadata(name) {
  return JSON.parse(readFileSync(
    resolve("node_modules", name, "package.json"), "utf8",
  ));
}

function runCli(name, command, args, extraEnvironment = {}) {
  const pkg = metadata(name);
  const entry = typeof pkg.bin === "string" ? pkg.bin : pkg.bin[command];
  const result = spawnSync(process.execPath, [
    resolve("node_modules", name, entry),
    ...args,
  ], {
    stdio: "inherit",
    timeout: 180_000,
    env: { ...process.env, ...extraEnvironment },
  });
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}

// Confirm actual content loads before auditing the production-mode site.
const browser = await chromium.launch({
  executablePath: paths.chrome,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage();
  await page.goto(target, { waitUntil: "domcontentloaded" });
  await page.getByRole("article").nth(2).waitFor({
    state: "visible", timeout: 20_000,
  });
  assert.equal(await page.getByRole("article").count(), 3);
  await page.getByRole("complementary", {
    name: "Down to Earth Coffee", exact: true,
  }).waitFor({ state: "visible" });
} finally {
  await browser.close();
}

const lighthouseStatus = runCli("lighthouse", "lighthouse", [
  target,
  "--quiet",
  "--no-enable-error-reporting",
  "--preset=desktop",
  "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
  "--output=json",
  "--output=html",
  "--output-path=/reports/lighthouse",
  "--only-categories=performance,accessibility,best-practices,seo",
], { CHROME_PATH: paths.chrome });

const axeStatus = runCli("@axe-core/cli", "axe", [
  target,
  "--chrome-path=" + paths.chrome,
  "--chromedriver-path=" + paths.driver,
  "--chrome-options=no-sandbox,disable-dev-shm-usage",
  "--tags=wcag2a,wcag2aa,wcag21a,wcag21aa",
  "--load-delay=2000",
  "--timeout=60",
  "--save=axe.json",
  "--dir=/reports",
  "--exit",
]);

const lighthouse = JSON.parse(
  readFileSync("/reports/lighthouse.report.json", "utf8"),
);
const axe = JSON.parse(readFileSync("/reports/axe.json", "utf8"));
const axeResults = Array.isArray(axe) ? axe : [axe];
const violations = axeResults.flatMap((result) => result.violations ?? []);

const summary = {
  tested_at_utc: new Date().toISOString(),
  scope: "Docker-based desktop audit of the local production-mode stack",
  browser_build: paths.buildId,
  lighthouse_version: metadata("lighthouse").version,
  axe_cli_version: metadata("@axe-core/cli").version,
  rendered_properties_before_audits: 3,
  rendered_sponsor_before_audits: true,
  lighthouse_exit_code: lighthouseStatus,
  axe_exit_code: axeStatus,
  lighthouse_scores: Object.fromEntries(
    Object.entries(lighthouse.categories).map(
      ([name, category]) => [name, category.score],
    ),
  ),
  axe_violation_count: violations.length,
  axe_violations: violations.map((item) => ({
    id: item.id,
    impact: item.impact,
    help: item.help,
  })),
  passed: lighthouseStatus === 0
    && axeStatus === 0
    && !lighthouse.runtimeError
    && lighthouse.categories.accessibility.score === 1
    && violations.length === 0,
};

writeFileSync(
  "/reports/summary.json",
  JSON.stringify(summary, null, 2) + "\n",
);
console.log(JSON.stringify(summary, null, 2));

if (!summary.passed) process.exitCode = 1;
