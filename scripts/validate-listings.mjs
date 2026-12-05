import { readFileSync } from "node:fs";
import { validateListingCatalog } from "../src/lib/contracts/listing-catalog.ts";

function main() {
  const [file, option, ...extra] = process.argv.slice(2);
  if (!file || extra.length || (option && option !== "--expect-five")) {
    console.error("Usage: node scripts/validate-listings.mjs FILE [--expect-five]");
    return 1;
  }

  let input;
  try {
    input = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.log(JSON.stringify({
      valid: false,
      file,
      issues: [{
        path: "$",
        code: "input_error",
        message: "Could not read or parse JSON input.",
      }],
    }, null, 2));
    return 1;
  }

  const result = validateListingCatalog(input);
  const issues = result.success ? [] : [...result.issues];

  if (result.success && option === "--expect-five" &&
      result.data.properties.length !== 5) {
    issues.push({
      path: "properties",
      code: "record_count",
      message: "The generation experiment requires exactly five properties.",
    });
  }

  console.log(JSON.stringify({
    valid: issues.length === 0,
    file,
    ...(result.success ? { property_count: result.data.properties.length } : {}),
    issues,
  }, null, 2));

  return issues.length ? 1 : 0;
}

process.exitCode = main();
