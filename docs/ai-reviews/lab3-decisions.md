# Lab 3 AI review decisions

## ChatGPT review

The review identified the need to separate Property, Sponsor, and
PropertySponsor; validate unknown input at runtime; preserve numeric
prices and UUIDs in the domain contract; and format presentation data
only after successful validation.

Accepted: a single Zod structural source, inferred TypeScript types,
exported JSON Schema, supplemental relationship checks, and a server
validation boundary before passing records to Week 2 components.

Amenities use a controlled vocabulary. Free text would introduce
spelling variants; an editable Amenity/PropertyAmenity database model
is deferred because this lab uses a small fixed vocabulary.

## Independent Gemini review

Prompt: ../prompts/lab3-gemini-review.md.
Original response: lab3-gemini-review.txt.
The exact model name has not been recorded.

Accepted or clarified:
- Distinguish the five-record experiment from the reusable catalog.
- Reject duplicate amenities, IDs, and property/sponsor links.
- Check sponsor references and campaign date order.
- Separate valid catalog data from sponsor display eligibility.
- Document zero values, half-bath increments, and ZIP syntax scope.

Existing enforcement was retained where already implemented.
The revised generation prompt states these business rules explicitly.

Not adopted:
- The claim that URL validation checks only an HTTPS prefix.
  The existing contract also uses z.url().
- Moving ZIP solely for cosmetic nesting.
- Adding campaign, amenity, geography, or impression-event tables now.
  These are possible future models, not requirements of this JSON lab.

## Verification and limits

Both generated catalogs passed validation on their first local run.
No model validation error or correction is claimed.

Version 2 clarifies business rules; it did not repair a failed version 1.
Intentionally invalid handwritten fixtures independently verify rejection.

Automated checks passed: 30 unit tests, 3 browser core-flow tests,
1 accessibility test, lint, build, and git diff --check.

Native generation and compatibility decisions:
../evidence/lab3/experiment.md.

This decision record is included in the Lab 3 implementation commit;
identify that commit through Git history.
