# Lab 3 verification

## Contract and relationships

Canonical source: src/lib/contracts/listing-catalog.ts.
Export: schemas/listing-catalog.schema.json.
Decision record: docs/adr/001-data-contract.md.

Property and Sponsor use UUID primary keys. PropertySponsor uses the
parent property ID and referenced sponsor ID as its composite key.

Strict objects reject unknown fields. Structural validation is followed
by checks for duplicate IDs, links, amenities, missing references,
and reversed campaign dates.

TypeScript domain types are inferred from Zod. A test verifies that
the exported JSON Schema remains synchronized with that source.

## Structured-output experiment

Prompts:
- docs/prompts/lab3-generation-v1.md
- docs/prompts/lab3-generation-v2.md

Original responses:
- data/generated/listings-v1.raw.json
- data/generated/listings-v2.raw.json

Both validator reports show valid: true, property_count: 5, issues: [].
Reports are in docs/evidence/lab3/validation-v1.json and validation-v2.json.

The second prompt clarified business rules after AI review.
Neither response required manual repair. Invalid fixtures are
handwritten test cases, not evidence of failed Gemini output.

Native structured-output evidence is now recorded in
docs/evidence/lab3/experiment.md with the generation screenshot.
Versions 3 and 4 also passed strict validation with five properties.
The homepage continues using validated version 2.

## Observed local checks

- npm test: 30 tests passed across 4 files.
- npm run lint: passed.
- npm run build: passed, including TypeScript.
- git diff --check: passed.
- npm run test:e2e: 3 tests passed.
- npm run test:a11y: 1 test passed; no serious or critical violations
  detected by the configured audit on the tested page.

Required invalid fixtures fail for the expected missing-ID,
negative-price, malformed-ZIP, and unknown-field reasons.

Presentation tests verify UUID preservation, rejection without
renderable records, and linked sponsor eligibility.

The homepage validates the complete catalog before adapting data.
Invalid input produces an unavailable state. No invalid property
or sponsor records are passed to the listing components.

## Troubleshooting

An unresolved Vitest runtime alias was replaced with a relative import.
Stale Next.js files from another branch were removed from .next.
The subsequent tests, lint, and production build passed.

A later optional Chromium installation command reported an unsupported
mac13-arm64 platform. Both browser test commands had already passed.
No successful fresh Chromium installation is claimed.

## Scope

This lab does not implement a property detail route, live voice
integration, or database migration. The ADR identifies the minimum
facts those consumers would need.

Automated accessibility results do not establish complete WCAG
compliance or assistive-technology behavior.

## Individual contribution

Citlaly Juarez executed the local workflow, generated and preserved
the AI responses, obtained Gemini's critique, and ran the reported
verification commands. ChatGPT assisted with contract design,
implementation, review, and troubleshooting.

This record is included with the Lab 3 implementation commit.
The PR and hosted preview still need verification.
