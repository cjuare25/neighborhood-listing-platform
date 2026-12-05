import { mkdirSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { ListingCatalogSchema } from "../src/lib/contracts/listing-catalog.ts";

const schema = z.toJSONSchema(ListingCatalogSchema, {
  target: "draft-2020-12",
  io: "input",
});

schema.title = "Synthetic neighborhood listing catalog";

mkdirSync(new URL("../schemas/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../schemas/listing-catalog.schema.json", import.meta.url),
  JSON.stringify(schema, null, 2) + "\n",
);

console.log("Exported schemas/listing-catalog.schema.json");
