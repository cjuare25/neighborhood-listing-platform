import Lab7Image from "./Lab7Image";
import { loadApprovedAssets } from "@/lib/lab7/assets";

export default async function Lab7Gallery() {
  const assets = await loadApprovedAssets();

  return (
    <section aria-labelledby="lab7-media-heading" className="mb-8">
      <h2 id="lab7-media-heading" className="mb-4 text-2xl font-bold">
        Reviewed image examples
      </h2>
      {assets.length === 0 ? (
        <p>No reviewed image derivatives are available.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {assets.map((asset) => (
            <figure key={asset.key}
              className="overflow-hidden rounded-xl border border-slate-400 bg-white">
              <Lab7Image src={asset.url} alt={asset.alt}
                eager={asset.key === "property-illustration"} />
              <figcaption className="space-y-3 p-5">
                <p>{asset.notice}</p>
                <p>{asset.attribution}</p>
                <p className="flex flex-wrap gap-4">
                  <a href={asset.sourceUrl}
                    className="text-blue-800 underline focus-visible:outline-4 focus-visible:outline-offset-4">
                    Photograph source
                  </a>
                  <a href={asset.licenseUrl}
                    className="text-blue-800 underline focus-visible:outline-4 focus-visible:outline-offset-4">
                    {asset.license}
                  </a>
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
