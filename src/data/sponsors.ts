import { sponsorsResponseSchema } from "@/lib/contracts/catalog";

export const sampleSponsors = sponsorsResponseSchema.parse({
  sponsors: [{
    id: 1,
    name: "Down to Earth Coffee",
    tier: "GOLD",
    destinationUrl: "https://example.com/down-to-earth-coffee",
    bannerUrl: "/assets/business-partner.jpg",
    bannerAlt: "Down to Earth Coffee storefront with large windows and outdoor seating.",
    status: "APPROVED",
  }],
}).sponsors;
