"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { PropertyCardProps } from "@/types";

export default function PropertyCard({
  property,
  isFavorite,
  onToggleFavorite,
}: PropertyCardProps) {
  const headingId = `property-title-${property.id}`;
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  return (
    <article
      aria-labelledby={headingId}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-md"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-200">
        {failedImageUrl === property.imageUrl ? (
          <div
            role="img"
            aria-label={`Property photo unavailable. ${property.imageAlt}`}
            className="relative flex h-full w-full items-center justify-center"
          >
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox="0 0 800 450"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
            >
              <rect width="800" height="450" fill="#e2e8f0" />
            </svg>
            <span
              aria-hidden="true"
              className="relative px-4 text-center font-semibold text-slate-700"
            >
              Property Photo Unavailable
            </span>
          </div>
        ) : (
          <Image
            src={property.imageUrl}
            alt={property.imageAlt}
            width={1280}
            height={720}
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="h-full w-full object-cover"
            onError={() => setFailedImageUrl(property.imageUrl)}
          />
        )}

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
            isFavorite ? "from" : "to"
          } favorites`}
          className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Featured property
          </p>
          <h3
            id={headingId}
            className="mt-2 text-2xl font-bold text-slate-900"
          >
            {property.detailUrl ? (
              <Link
                href={property.detailUrl}
                className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-blue-600"
              >
                {property.address}
              </Link>
            ) : property.address}
          </h3>
          <p className="mt-1 text-slate-700">{property.city}</p>
          <p className="mt-3 text-xl font-bold text-slate-900">
            {property.price}
          </p>
        </div>

        <ul aria-label="Property facts" className="list-disc pl-5 text-slate-700">
          <li>{property.bedrooms} bedrooms</li>
          <li>{property.bathrooms} bathrooms</li>
        </ul>

        {(property.detailUrl || property.agentPhone) && (
          <div className="mt-auto flex flex-col gap-3">
            {property.detailUrl && (
              <Link
                href={property.detailUrl}
                className="relative z-10 rounded-lg bg-blue-700 px-4 py-3 text-center font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                View details for {property.address}
              </Link>
            )}

            {property.agentPhone && (
              <a
                href={`tel:${property.agentPhone}`}
                className="relative z-10 rounded-lg border border-blue-700 px-4 py-3 text-center font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Call the agent for {property.address}
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
