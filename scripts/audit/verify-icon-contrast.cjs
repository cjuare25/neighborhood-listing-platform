const { chromium, expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");

function luminance(rgb) {
  const linear = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function main() {
  const browser = await chromium.launch();
  const samples = [];

  try {
    for (const scheme of ["light", "dark"]) {
      const context = await browser.newContext({
        colorScheme: scheme,
        viewport: { width: 1280, height: 900 },
      });

      try {
        const page = await context.newPage();
        const response = await page.goto("http://127.0.0.1:3003/");
        expect(response.status()).toBe(200);
        await expect(page.getByRole("article")).toHaveCount(3);

        const cards = page.getByRole("article");
        for (let index = 0; index < 3; index += 1) {
          const button = cards.nth(index).getByRole("button");
          await expect(button).toHaveAttribute("aria-pressed", "false");

          for (const pressed of [false, true]) {
            if (pressed) await button.press("Enter");
            await expect(button).toHaveAttribute(
              "aria-pressed", String(pressed),
            );

            const colors = await button.evaluate((element) => {
              const symbol = element.querySelector("span");
              const buttonStyle = getComputedStyle(element);
              const symbolStyle = getComputedStyle(symbol);

              function rgba(color) {
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = 1;
                const context = canvas.getContext("2d");
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                return Array.from(context.getImageData(0, 0, 1, 1).data);
              }

              return {
                foreground_css: symbolStyle.color,
                background_css: buttonStyle.backgroundColor,
                foreground_rgba: rgba(symbolStyle.color),
                background_rgba: rgba(buttonStyle.backgroundColor),
                symbol_opacity: symbolStyle.opacity,
                button_opacity: buttonStyle.opacity,
              };
            });

            assert.equal(colors.foreground_rgba[3], 255);
            assert.equal(colors.background_rgba[3], 255);
            assert.equal(colors.symbol_opacity, "1");
            assert.equal(colors.button_opacity, "1");

            const ratio = contrast(
              colors.foreground_rgba.slice(0, 3),
              colors.background_rgba.slice(0, 3),
            );
            const sample = {
              theme: scheme,
              property_card: index + 1,
              pressed,
              ...colors,
              contrast_ratio: ratio,
              meets_non_text_3_to_1: ratio >= 3,
              meets_text_4_5_to_1: ratio >= 4.5,
            };
            samples.push(sample);
            assert.ok(ratio >= 4.5, "Icon failed the conservative contrast check.");
          }

          await button.press("Enter");
          await expect(button).toHaveAttribute("aria-pressed", "false");
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const result = {
    tested_at_utc: new Date().toISOString(),
    passed: samples.length === 12
      && samples.every((sample) => sample.meets_text_4_5_to_1),
    method: "Computed rendered CSS colors converted to sRGB and evaluated using relative luminance.",
    scope: "Three favorite icons, both pressed states, light and dark themes.",
    limitation: "Does not establish icon recognizability, forced-colors behavior, or complete WCAG conformance.",
    samples,
  };

  await writeFile(
    "docs/evidence/appsec-wcag/icon-contrast.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log("PASS: all 12 icon/state/theme samples exceed 4.5:1.");
  console.log("Lowest measured ratio:",
    Math.min(...samples.map((sample) => sample.contrast_ratio)).toFixed(2) + ":1");
  console.log("Saved: docs/evidence/appsec-wcag/icon-contrast.json");
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
