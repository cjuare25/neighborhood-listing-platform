# Manual Verification

Tester: Citlaly Juarez

Date: December 13, 2026

Environment: Chrome on macOS, using the forwarded production-mode
Docker application on port 8080.

These results were reported by the student after performing the checks.
They are not automated results or a complete accessibility certification.

| Check | Reported result |
| --- | --- |
| Keyboard navigation through skip link, search, and favorites; visible focus | Pass |
| VoiceOver announces the updated result count after a Pasadena search | Pass |
| Layout at 375 px: no overlapping content or horizontal scrolling | Pass |
| Favorite remains selected after refreshing | Pass |

## Remaining scope

These checks do not establish behavior in every browser or assistive
technology. Forced-colors mode, zoom/reflow at other sizes, optional
detail-link overlays, and screen-reader behavior for storage failures,
the 1,000-favorite limit, and retry recovery were not separately reported.
