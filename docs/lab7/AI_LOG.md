# Lab 7 AI collaboration log

Implementation commit: fad18d5c7a9066117c1021eca709ab5bedaaf6d8

## Prompt and tools

Prompt: `ai/GEMINI_PROMPT.txt`.
ChatGPT generation and critique: `ai/raw/chatgpt-variants.json`.
Gemini response extract: `ai/raw/gemini-extract.json`.
Optional complete transcript: `ai/raw/gemini-review.md`, if saved.
Model versions were not independently recorded.

The prompt restricts generation to the fictional source facts, fewer than
120 characters, and a fact-to-phrase trace. It prohibits invented facts,
superlatives, guarantees, urgency, and demographic targeting.

## Useful output

Three ChatGPT variants were generated and checked for length. Gemini found
no unsupported claims or prohibited language in those drafts and identified
that the short text omits address and dates. The UI displays these source
facts separately beside the copy.

## Rejected or corrected output

Gemini's three new blurbs reported character counts of 110, 111, and 110;
programmatic verification found 113, 118, and 113. All fit the limit, but
the reported counts were rejected as inaccurate.

The wording “through Jan 1, 2028” was rejected because the approved source
ends at the start of that day, UTC, exclusive. Abbreviated alternatives
were not adopted because they omit the exact boundary.

See `ai/REVIEW_DECISIONS.md`. Exact-end exclusion is covered by unit and
browser tests.

## Human verification

Reviewer: Citlaly Juarez
UTC date/time: 2026-12-20T08:09:23.596Z
Selected copy: chatgpt-1, 65 characters.
Four WebP crops were explicitly reviewed through the recorded workflow.
See `reviews/human-approval-v1.json`.

The reviewer initially pasted file paths at a confirmation prompt.
The script stopped without recording approval. A subsequent explicit
confirmation completed the review. An instruction sentence accidentally
entered as the Gemini model name was corrected to “Not recorded.”

## Implementation and verification

AI assistance produced draft code and test suggestions. Actual terminal
results show 229 unit/component tests and nine browser tests passed.
The production build and lint passed. Performance results include the
score decrease and measurement limitations rather than claiming a speedup.
The first gallery implementation's render-time clock read was corrected
after lint rejected it. Approval was not inferred from an AI response.

## Docker integration correction

CI exposed missing content-file COPY instructions in the Docker build.
The development and production-builder Dockerfiles were corrected.
A fresh production Docker build and seven isolated runtime checks passed.
No approval, copy, image, or performance measurement was changed.
