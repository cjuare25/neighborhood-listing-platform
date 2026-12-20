import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

const assets = [
  {
    key: "property-illustration",
    input: "public/assets/property-listing.jpg",
    expectedSha256: "8089869e8af561d3986eb15c034dc759625d8ce3e6e1375da605980e0c434696",
    creator: "Shixart1985",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Modern_house_exterior_with_red_roof_and_landscaped_garden_under_clear_blue_sky.jpg",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    purpose: "Informational illustration; not a photograph of the sample listing.",
    alt: "Illustrative house exterior with a tile roof and garden.",
    attribution: "House photograph by Shixart1985, CC BY 2.0. Cropped, resized, and re-encoded.",
  },
  {
    key: "coffee-storefront",
    input: "public/assets/business-partner.jpg",
    expectedSha256: "72557ebfb7b4a4a76a1d063dfa44b5250a12f5e89c66a0ca4b725f192d3d7946",
    creator: "Andy Li",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Down_to_Earth_Coffee_Storefront.jpg",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    purpose: "Documentary illustration of a Brighton, UK storefront; no sponsorship or offer is implied.",
    alt: "Down to Earth Coffee storefront in Brighton, United Kingdom.",
    attribution: "Storefront photograph by Andy Li, CC0 1.0. Cropped, resized, and re-encoded.",
  },
];

await mkdir("public/assets/lab7", { recursive: true });
await mkdir("docs/evidence/lab7", { recursive: true });

async function preserveOrWrite(path, bytes) {
  let previous;
  try {
    previous = await readFile(path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (previous && !previous.equals(bytes)) {
    throw new Error("Existing derivative differs; preserved: " + path);
  }
  if (!previous) await writeFile(path, bytes);
}

const inventory = [];

for (const asset of assets) {
  const original = await readFile(asset.input);
  if (hash(original) !== asset.expectedSha256) {
    throw new Error("Source image changed; review provenance: " + asset.input);
  }

  const metadata = await sharp(original).metadata();
  const derivatives = [];

  for (const width of [640, 960, 1280]) {
    const height = width * 9 / 16;

    for (const format of ["webp", "avif"]) {
      let pipeline = sharp(original)
        .rotate()
        .resize(width, height, {
          fit: "cover",
          position: "centre",
          withoutEnlargement: true,
        });

      pipeline = format === "webp"
        ? pipeline.webp({ quality: 75, effort: 5 })
        : pipeline.avif({ quality: 50, effort: 5 });

      const bytes = await pipeline.toBuffer();
      const outputMetadata = await sharp(bytes).metadata();

      if (
        outputMetadata.width !== width
        || outputMetadata.height !== height
        || outputMetadata.exif
      ) {
        throw new Error("Unexpected dimensions or retained EXIF metadata.");
      }

      const path = `public/assets/lab7/${asset.key}-${width}.${format}`;
      await preserveOrWrite(path, bytes);

      const derivative = {
        path,
        url: path.replace(/^public/, ""),
        width,
        height,
        format,
        bytes: bytes.length,
        sha256: hash(bytes),
        containsExif: false,
      };
      derivatives.push(derivative);
      console.log(`${path}: ${bytes.length} bytes`);
    }
  }

  inventory.push({
    ...asset,
    repositoryCustodian: "Team E — Echo",
    approvalStatus: "pending_human_review",
    approvedBy: null,
    approvedAt: null,
    expiresAt: null,
    expirationNote: "No asset expiration recorded; campaign dates are enforced separately.",
    source: {
      width: metadata.width,
      height: metadata.height,
      bytes: original.length,
      sha256: hash(original),
      containsExif: Boolean(metadata.exif),
    },
    transformations: [
      "Centered 16:9 crop",
      "Responsive resize",
      "Lossy WebP or AVIF encoding",
      "Embedded metadata omitted",
    ],
    derivatives,
  });
}

await writeFile(
  "docs/evidence/lab7/image-build.json",
  JSON.stringify({
    generatedAt: new Date().toISOString(),
    sharpVersion: sharp.versions.sharp,
    assets: inventory,
    humanReviewCompleted: false,
    originalFilesModified: false,
  }, null, 2) + "\n",
);

console.log("Saved image-build.json; new derivatives await human review.");
