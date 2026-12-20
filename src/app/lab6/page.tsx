import Lab6Sponsor from "@/components/Lab6Sponsor";

const properties = [
  {
    "id": "d1254f88-0f50-5fef-bdd8-e9886808dc6b",
    "zipCode": "91101",
    "title": "Fictional exact ZIP property"
  },
  {
    "id": "673bb1d5-6601-5733-b0b5-5cdc2ea1e469",
    "zipCode": "91104",
    "title": "Fictional nearby property"
  },
  {
    "id": "2bf5f526-077e-54ff-bfcb-5bab65c9b4b0",
    "zipCode": "99999",
    "title": "Fictional house-message property"
  }
];

export default function Lab6Page() {
  return (
    <main id="main-content" className="mx-auto max-w-5xl bg-white px-5 py-10 text-slate-900">
      <h1 className="text-3xl font-bold text-slate-900">
        Contextual sponsor matching demonstration
      </h1>
      <p className="mt-4 text-slate-700">
        These properties and sponsors are fictional. Matches use property
        geography and campaign eligibility, without visitor profiling.
        Nearby distances are synthetic test values.
      </p>
      <div className="mt-8 grid gap-6">
        {properties.map((property) => (
          <article key={property.id}
            className="rounded-2xl border border-slate-300 bg-slate-50 p-5">
            <h2 className="text-2xl font-bold text-slate-900">
              {property.title}
            </h2>
            <p className="mt-2 text-slate-700">Property ZIP: {property.zipCode}</p>
            <Lab6Sponsor propertyId={property.id} />
          </article>
        ))}
      </div>
    </main>
  );
}
