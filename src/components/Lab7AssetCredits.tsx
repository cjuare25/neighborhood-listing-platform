import Link from "next/link";
import { loadApprovedAssets } from "@/lib/lab7/assets";

export default async function Lab7AssetCredits() {
  const assets = await loadApprovedAssets();

  return (
    <section aria-labelledby="media-credits-heading"
      className="mt-10 rounded-xl border border-slate-300 bg-white p-6 text-slate-900">
      <h2 id="media-credits-heading" className="text-xl font-bold">
        Image sources and demonstration notice
      </h2>
      <p className="mt-3">
        Listing photographs are illustrative. The Brighton storefront
        photograph does not establish a local sponsorship or commercial offer.
      </p>
      <ul className="mt-4 list-disc space-y-4 pl-5">
        {assets.map((asset) => (
          <li key={asset.key}>
            <p>{asset.attribution}</p>
            <p className="mt-1 flex flex-wrap gap-4">
              <a href={asset.sourceUrl}
                className="text-blue-800 underline focus-visible:outline-4 focus-visible:outline-offset-4">
                Photograph source
              </a>
              <a href={asset.licenseUrl}
                className="text-blue-800 underline focus-visible:outline-4 focus-visible:outline-offset-4">
                {asset.license}
              </a>
            </p>
          </li>
        ))}
      </ul>
      <Link href="/lab7"
        className="mt-5 inline-block font-semibold text-blue-800 underline focus-visible:outline-4 focus-visible:outline-offset-4">
        View the reviewed media and copy demonstration
      </Link>
    </section>
  );
}
