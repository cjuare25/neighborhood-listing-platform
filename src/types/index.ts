// Compile-time types are inferred from shared runtime contracts.
import type { z } from "zod";
import type {
  propertySchema,
  sponsorSchema,
  sponsorStatusSchema,
  sponsorTierSchema,
} from "@/lib/contracts/catalog";

export type Property = z.infer<typeof propertySchema>;
export type Sponsor = z.infer<typeof sponsorSchema>;
export type SponsorTier = z.infer<typeof sponsorTierSchema>;
export type SponsorStatus = z.infer<typeof sponsorStatusSchema>;

export interface PropertyCardProps {
  property: Property;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export interface SponsorBannerProps {
  sponsor: Sponsor;
}

export interface SearchFilterValues {
  /** Empty means all cities; otherwise validate against supplied cities. */
  city: string;
  /** Validate as a finite, nonnegative integer; zero means no minimum. */
  minBedrooms: number;
}

export interface SearchFiltersProps {
  cities: readonly string[];
  onSearch: (filters: SearchFilterValues) => void;
  /** Initial values only; subsequent changes do not reset the form. */
  initialFilters?: Partial<SearchFilterValues>;
  syncKey?: string;
  bedroomOptions?: readonly number[];
}
