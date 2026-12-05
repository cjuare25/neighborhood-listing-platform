# AI Studio generation experiment

## Evidence

- Generation model shown: Gemini 4 Hydrogen (gemini-4-hydrogen).
- Final run: December 5, 2026.
- Version 4 used the contents of docs/prompts/lab3-generation-v2.md.
- Native Structured outputs was enabled.
- URL context was also enabled in the final settings screenshot.
  No claim is made that external URLs were actually consulted.
- The final run used the existing temporary chat and its prior context.
- Screenshot: ai-studio-generation.png.

## Iterations

1. Version 1: initial schema-in-prompt generation.
2. Version 2: clarified business rules after review.
3. Version 3: structured output enabled, but the follow-up message
   mistakenly contained a Terminal command rather than the prompt text.
4. Version 4: the actual prompt contents were pasted and generation
   was repeated with structured output enabled.

All four saved responses passed the strict local validator with
exactly five properties and no issues. Responses remain unchanged.
No malformed model response or manual data repair is claimed.

The first two runs' exact model/settings were not independently
recorded. The generation screenshot does not identify the model
used for the earlier independent Gemini critique.

## Schema compatibility

AI Studio rejected the canonical Draft 2020-12 schema with:
Unknown key "const".

The fix was at the provider-configuration layer:
scripts/export-ai-studio-schema.mjs derives a compatibility projection
from the canonical exported schema. It does not weaken or replace
the application's local contract.

Provider schema: schemas/listing-catalog.ai-studio.json.
Omitted keywords: schemas/listing-catalog.ai-studio-notes.json.

The local Zod and business validator remains authoritative for
literal values, strict unknown-field rejection, formats, increments,
uniqueness, reference integrity, and date ordering.

## UI and validation

The homepage deliberately continues using validated version 2.
Version 4 supplies the native structured-output experiment evidence.

Validation reports: validation-v1.json through validation-v4.json.
Intentionally invalid fixtures are separate handwritten test cases.
