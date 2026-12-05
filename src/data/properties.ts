// Imported by the Server Component; only validated view data reaches the UI.
import rawCatalog from "../../data/generated/listings-v2.raw.json";
import { buildCatalogView } from "@/lib/contracts/catalog-view";

export const listingData = buildCatalogView(rawCatalog);
