import { readFileSync, writeFileSync } from "node:fs";

const source = JSON.parse(
  readFileSync("schemas/listing-catalog.schema.json", "utf8"),
);

const supported = new Set([
  "type", "description", "enum",
  "minimum", "maximum", "minItems", "maxItems",
]);
const deferred = [];

function convert(schema, path = "$") {
  const output = {};

  for (const [key, value] of Object.entries(schema)) {
    if (key === "properties") {
      output.properties = Object.fromEntries(
        Object.entries(value).map(([name, child]) => [
          name, convert(child, `${path}.properties.${name}`),
        ]),
      );
    } else if (key === "items") {
      output.items = convert(value, `${path}.items`);
    } else if (key === "required" || supported.has(key)) {
      output[key] = value;
    } else if (key === "const" && typeof value === "string") {
      output.enum = [value];
    } else {
      deferred.push({ path, keyword: key, value });
    }
  }

  if (Object.hasOwn(schema, "const") &&
      typeof schema.const !== "string") {
    output.description = [
      output.description,
      `Must equal ${JSON.stringify(schema.const)}; checked locally.`,
    ].filter(Boolean).join(" ");
  }

  return output;
}

const compatible = convert(source);

// Exactly five records is specific to this generation experiment.
compatible.properties.properties.minItems = 5;
compatible.properties.properties.maxItems = 5;

writeFileSync(
  "schemas/listing-catalog.ai-studio.json",
  JSON.stringify(compatible, null, 2) + "\n",
);
writeFileSync(
  "schemas/listing-catalog.ai-studio-notes.json",
  JSON.stringify({
    purpose: "Generation-only compatibility projection",
    source: "schemas/listing-catalog.schema.json",
    experiment_property_count: 5,
    omitted_keywords: deferred,
    enforcement: "The unchanged local validator remains authoritative.",
  }, null, 2) + "\n",
);

console.log("Created AI Studio schema and compatibility notes.");
