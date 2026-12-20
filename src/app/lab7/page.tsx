import Lab7Gallery from "@/components/Lab7Gallery";
import Lab7Offer from "@/components/Lab7Offer";

export default function Lab7Page() {
  return (
    <main id="main-content" tabIndex={-1}
      className="min-h-screen bg-slate-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">
          Media and reviewed marketing copy
        </h1>
        <p className="mb-8 mt-4">
          This classroom demonstration uses fictional business facts.
          Draft, rejected, expired, and unreviewed copy is not displayed.
        </p>
        <Lab7Gallery />
        <Lab7Offer />
      </div>
    </main>
  );
}
