# AI Accessibility and Interaction Review

## Review provenance

ChatGPT reviewed source supplied during implementation and interpreted
student-supplied terminal results. Gemini supplied an initial static
review and a revised review after receiving supplemental source.
Gemini's exact model version was not recorded.

This is a summary of the actual review exchanges, not a verbatim
transcript. Neither review establishes full WCAG compliance.
Gemini explicitly stated that it did not execute the application,
tests, or a screen reader.

## Findings and dispositions

| Finding | Assessment and disposition |
| --- | --- |
| Results status hidden during loading | ChatGPT identified an announcement reliability risk. The status container now stays mounted without hidden, with explicit polite/atomic semantics. A delayed-response browser test passes. |
| Favorites-limit announcement | Gemini identified missing live semantics. A persistent polite/atomic region now announces the limit; its browser test passes. |
| Empty loading messages | Empty live regions are valid. Property completion is conveyed through the result-count status. Sponsor completion announcements remain a manual-review consideration. |
| Option-array dependencies | A reusable-component risk. The current loader preserves equal option-array identity, and default bedroom options are a module constant. Debounce integration tests pass. |
| Arial overrides Geist | Styling consistency observation; existing typography retained. No font-related accessibility failure was established. |
| Stretched heading-link overlay | Heading links are valid. Independent favorite controls have unit coverage. Pointer layering and focus clipping with optional detail links remain manual/browser verification items; seed listings omit detail URLs. |
| Retry focus | Keyboard recovery tests pass. Disabling/removing retry controls still warrants manual assistive-technology verification. |
| Incomplete favorites module | Caused by truncated review input. Gemini withdrew this finding after receiving the complete module. Storage failure and cross-tab browser tests pass. |
| Stale query after pushState | Gemini withdrew this claim. URL restoration, history navigation, and server filtering have passing browser tests. |
| Invalid heading/article naming | Gemini withdrew this claim and confirmed the heading link and aria-labelledby structure are valid. |

## Test investigation

A broad alert locator matched unrelated listing and sponsor errors.
Sponsor assertions were scoped to their relevant message. Sponsor tests
use valid property/filter fixtures, while search integration tests
continue to exercise actual API filtering.

Repeated runs exhausted the local shared API rate limit and returned
HTTP 429. After the window expired, HTTP 200 returned and all 22 browser
tests passed. Rate limiting was not disabled or increased.

## Manual verification pending

- Screen-reader announcements for searches, favorites limits, storage
  fallback, and retry/recovery.
- Keyboard focus visibility and optional stretched-link hit areas.
- Mobile reflow and zoom.
- Forced-colors behavior where a suitable environment is available.

These manual checks are not recorded as passed.

## Subsequent student manual verification

The student subsequently reported passing keyboard navigation, a
VoiceOver result-count announcement, layout at 375 px, and favorite
persistence after refresh. See [manual results](MANUAL_CHECKS.md).
Other manual-review suggestions above remain unverified.
