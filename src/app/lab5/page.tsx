import Link from "next/link";
import Lab5Listings from "@/components/Lab5Listings";

export default function Lab5Page() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-slate-100 px-6 py-10 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="font-semibold text-blue-700 underline focus-visible:outline-4 focus-visible:outline-offset-4">
          Back to neighborhood listings
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Persistent property listings</h1>
        <p className="mb-8 mt-3">
          Fictional listings for classroom demonstration.
        </p>
        <Lab5Listings />
      </div>
    </main>
  );
}
