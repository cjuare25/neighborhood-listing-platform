const { chromium, expect } = require("@playwright/test");
const AxePackage = require("@axe-core/playwright");
const AxeBuilder = AxePackage.default ?? AxePackage;
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const BASE = "http://127.0.0.1:3003";
const phase = process.argv[2] ?? "initial";
if (!["initial", "final"].includes(phase)) {
  throw new Error("Use initial or final as the evidence phase.");
}
const root = path.join("docs/evidence/appsec-wcag", "a11y-" + phase);

async function main() {
  await mkdir(root, { recursive: true });
  const browser = await chromium.launch();
  const results = [];

  try {
    for (const route of ["/", "/lab6"]) {
      for (const scheme of ["light", "dark"]) {
        const label = (route === "/" ? "home" : "lab6") + "-" + scheme;
        const context = await browser.newContext({
          viewport: { width: 1280, height: 900 },
          colorScheme: scheme,
          reducedMotion: "reduce",
        });
        const page = await context.newPage();

        try {
          const response = await page.goto(BASE + route);
          expect(response.status()).toBe(200);
          await expect(page.getByRole("article")).toHaveCount(3);

          if (route === "/lab6") {
            await expect(page.getByText(
              "Sponsored · Demonstration sponsor", { exact: true },
            )).toHaveCount(2);
            await expect(page.getByText(
              "House message", { exact: true },
            )).toBeVisible();
          }

          const report = await new AxeBuilder({ page })
            .include("main")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze();

          await writeFile(
            path.join(root, label + ".json"),
            JSON.stringify(report, null, 2) + "\n",
          );

          const findings = report.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            affected_nodes: violation.nodes.length,
            examples: violation.nodes.slice(0, 3).map((node) => ({
              target: node.target,
              explanation: node.failureSummary,
            })),
          }));

          results.push({
            page: route,
            color_scheme: scheme,
            http_status: response.status(),
            violation_count: report.violations.length,
            incomplete_rule_count: report.incomplete.length,
            findings,
          });

          console.log(
            label + ": " + report.violations.length
            + " axe violations; " + report.incomplete.length
            + " rules marked incomplete.",
          );
          for (const finding of findings) {
            console.log(JSON.stringify(finding, null, 2));
          }

          await page.screenshot({
            path: path.join(root, label + ".png"),
            fullPage: true,
          });
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  const passed = results.length === 4
    && results.every((result) => result.violation_count === 0);

  await writeFile(
    path.join(root, "summary.json"),
    JSON.stringify({
      tested_at_utc: new Date().toISOString(),
      scope: "Main content on two local pages, light and dark modes",
      passed,
      results,
      limitation: "Automated checks do not establish complete WCAG conformance.",
    }, null, 2) + "\n",
  );

  console.log("Saved accessibility reports and screenshots in:", root);
  if (!passed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
