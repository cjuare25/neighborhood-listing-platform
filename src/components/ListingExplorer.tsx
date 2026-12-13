"use client";

import { useFavorites } from "@/lib/favorites-store";
import PropertyCard from "@/components/PropertyCard";
import SearchFilters from "@/components/SearchFilters";
import type { Property, SearchFilterValues } from "@/types";

interface ListingExplorerProps {
  properties: readonly Property[];
  resultsAvailable?: boolean;
  filters: SearchFilterValues;
  cities: readonly string[];
  bedroomOptions: readonly number[];
  onSearch: (filters: SearchFilterValues) => void;
  searchKey: string;
}

export default function ListingExplorer({
  properties,
  resultsAvailable = true,
  filters,
  cities,
  bedroomOptions,
  onSearch,
  searchKey,
}: ListingExplorerProps) {
  const { favoriteIds, persistent, limitReached, toggleFavorite } = useFavorites();

  const matchingProperties = properties;

  return (
    <div>
      {!persistent && (
        <p aria-live="polite" className="mb-4 text-slate-700">
          Favorites work for this page session only because browser storage is unavailable.
        </p>
      )}
      <p
        aria-live="polite"
        aria-atomic="true"
        className="mb-4 text-slate-700"
      >
        {limitReached
          ? "You have reached the limit of 1,000 saved properties."
          : ""}
      </p>

      <p className="mb-5 text-slate-700">
        Demonstration listings share an illustrative property photograph.
      </p>

      <SearchFilters
        cities={cities}
        bedroomOptions={bedroomOptions}
        onSearch={onSearch}
        initialFilters={filters}
        syncKey={searchKey}
      />

      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="mb-4 font-medium text-slate-900"
      >
        {resultsAvailable ? (
          <>

        {matchingProperties.length}{" "}
        {matchingProperties.length === 1 ? "property" : "properties"} found.
        {" "}City: {filters.city || "All cities"}.
        {" "}Minimum bedrooms: {filters.minBedrooms === 0
          ? "Any bedroom count"
          : `${filters.minBedrooms}+`}.
        {matchingProperties.length === 0 &&
          " Try another city or a lower minimum bedroom count."}
          </>
        ) : null}
      </p>

      {!resultsAvailable ? null : matchingProperties.length > 0 ? (
        <ul
          aria-label="Property listings"
          className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3"
        >
          {matchingProperties.map((property) => (
            <li key={property.id} className="min-w-0">
              <PropertyCard
                property={property}
                isFavorite={favoriteIds.includes(property.id)}
                onToggleFavorite={() => toggleFavorite(property.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-slate-300 bg-white p-5 text-slate-700">
          No properties match these filters. Try another city or a lower
          minimum bedroom count.
        </p>
      )}
    </div>
  );
}
