# ADR 001: Validated listing data contract

Status: Accepted for the Lab 3 synthetic-data implementation.

## Context

Week 2 components use handwritten sample data and compile-time interfaces.
Property IDs are numeric and prices are formatted strings.
These types do not validate AI-generated JSON at runtime.

Minimum facts:

| Use | Facts |
| --- | --- |
| Property card | ID, street, city/state, price, bedrooms, bathrooms |
| Detail page | Card facts, ZIP, square feet, amenities |
| Sponsor selection | Sponsor identity, tier, status, campaign dates, ZIP, distance, impressions |
| Voice response | Validated property facts and linked sponsor names |

## Decision

Use Zod as the structural source of truth.
Infer domain TypeScript types and export JSON Schema Draft 2020-12.
Do not independently hand-maintain another domain interface or JSON Schema.

Property uses property_id as its UUID primary key.
Sponsor uses sponsor_id as its UUID primary key.
PropertySponsor has the composite key (property_id, sponsor_id).

The JSON catalog contains properties and a separate sponsor catalog.
Each property's local_sponsors contains link objects.
The parent supplies property_id; each link supplies sponsor_id,
property-specific distance_miles, and impressions.
Sponsor names and other catalog facts are not copied into each property.

For this lab, each sponsor has one campaign and one target ZIP.
Multiple campaigns or service areas would require additional entities.

Business assumptions:

- Price is a USD sale amount, matching the existing examples.
- Price is numeric, nonnegative, and limited to cent increments.
- Bedrooms and square feet are nonnegative integers.
- Zero bedrooms permits studio listings.
- Bathrooms use nonnegative half-bath increments.
- Addresses are US addresses; ZIP is a five-digit string.
- Amenities use a controlled vocabulary.
- Empty local_sponsors means no linked sponsor.
- Pending/rejected sponsors are valid data but are ineligible for display.
- as_of_date makes the synthetic campaign-selection example reproducible.
- Images and their alternative text are trusted presentation assets.
- The generation experiment requires five properties; the reusable
  structural catalog contract permits one or more.

Every object rejects unknown fields.
Validation must not coerce values or silently repair raw model output.

Additional business validation must check unique IDs, unique links,
duplicate amenities, sponsor references, and campaign date ordering.
These checks go beyond the exported structural JSON Schema.

Validate on the server before adapting records for Week 2 components.
Invalid input must produce a safe unavailable state without rendering it.

## Alternatives

- JSON Schema plus a separate validator and generated types:
  valid alternative, but adds tooling beyond the already-installed Zod.
- Manually maintained interfaces and schemas:
  rejected because their runtime and compile-time rules can drift.
- Free-text amenities:
  flexible, but creates spelling and filtering inconsistencies.
- An Amenity table and PropertyAmenity join table:
  useful for an editable catalog; deferred for this small controlled list.

## Consequences

Raw AI responses must remain unchanged and labeled synthetic.
Validation errors and regeneration decisions must be recorded.
UI formatting happens after validation.
Referential integrity and eligibility require business validation.
This contract does not modify the live database or connect voice services.

## Review and verification

ChatGPT and Gemini review decisions are recorded in
../ai-reviews/lab3-decisions.md.

The contract permits empty amenity arrays and rejects duplicates.
ZIP checks syntax, not geographic truth. Zero-valued metrics are
permitted by this classroom contract; bathrooms use half increments.

Campaign dates are inclusive. Pending, rejected, expired, future, or
wrong-ZIP sponsors may be valid catalog records but are ineligible
for the demonstration date and property. The homepage partner is
selected from links belonging to the first featured property.

Both original five-property generations passed local validation.
The second prompt clarified rules rather than repairing a failed output.

Thirty unit tests, three browser core-flow tests, one accessibility
test, lint, build, and whitespace checks passed locally.
See ../lab3-verification.md for evidence and limitations.

Native structured-output evidence and provider-schema compatibility
decisions are recorded in ../evidence/lab3/experiment.md.
The canonical local contract remains unchanged.
