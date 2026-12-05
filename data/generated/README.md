# Synthetic AI-generated listing data

These fictional classroom records are not real property listings,
business endorsements, or verified geographic information.

- listings-v1.raw.json: original first-generation response.
- listings-v2.raw.json: original response to the clarified prompt.
- Both responses passed local validation with exactly five properties.
- Raw responses were preserved without manual data repair.
- The homepage consumes version 2 through server-side validation.

Prompts: ../../docs/prompts/lab3-generation-v1.md and
../../docs/prompts/lab3-generation-v2.md.

Validation reports: ../../docs/evidence/lab3/.

Versions 3 and 4 and their validator reports are also preserved.
Version 4 documents native structured output with Gemini 4 Hydrogen.
See ../../docs/evidence/lab3/experiment.md for settings, compatibility
limitations, and iteration history. The homepage still uses version 2.
