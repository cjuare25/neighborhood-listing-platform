# Lab 6 AI Collaboration Log

Student: Citlaly Juarez

## Prompt and supplied material

Prompt pattern:
Act as an adversarial tester for this contextual sponsor-selection
function. Generate boundary cases involving dates, ZIP codes, empty
data, ties, unapproved records, and unsafe URLs. Do not propose user profiling.

The selector, initial tests, and policy were supplied for review.
See AI_PROMPT.md, CHATGPT_INITIAL_REVIEW.md, and
GEMINI_REVIEW_BUNDLE.md in this directory.

## ChatGPT contribution

ChatGPT proposed the pure selector, strict contracts, server-only query
adapter, minimal event schema, signed receipts, safe redirect,
disclosure UI, test scripts, and CI workflow. The student executed
the commands and supplied terminal evidence for interpretation.

Subsequent debugging corrected test syntax, top-level await,
case-sensitive header assertions, and the global redirect header.
A development Fast Refresh reload loop was diagnosed from browser logs;
switching the local launcher to Webpack was followed by seven passing
browser tests. This does not establish a general Turbopack defect.

## Gemini contribution and decisions

Gemini performed static inspection only. Its exact model version was
not recorded. It did not execute tests or inspect a running browser.

| Finding | Decision and verification |
| --- | --- |
| Empty fragment delimiter bypass | Accepted; raw fragment rejection and regression test |
| Empty URL userinfo syntax | Accepted; authority guard and regression tests |
| Unicode whitespace | Accepted; whitespace guard and regression tests |
| Additional local-looking suffixes | Accepted as conservative class policy, not a complete DNS safety claim |
| Exported helper length bounds | Accepted; direct-call bounds and test |
| Missing geography provenance | Accepted; geographySource returned and synthetic/reference tests |
| Malformed duplicate quarantine | Deferred stricter raw-feed quarantine; current rule excludes duplicate schema-valid IDs and database PKs prevent duplicate campaign rows |

Rejected interpretation: a hostname suffix list alone proves public
routing or destination legitimacy. Exact administrative host approval
and first-hop syntax checks remain required.

Integration recommendations adopted: explicit query fields, no user
joins, database errors separated from no-match, revalidation before
redirect, temporary non-cacheable redirects, and minimal event fields.

No profiling or sensitive-trait targeting was added.

## Verification

- 53 Lab 6 selector/receipt tests passed within 177 total tests.
- 22 real HTTP/PostgreSQL checks passed.
- Seven browser tests passed, including disclosure, keyboard retry,
  unsafe response rejection, selected axe checks, and 375-pixel reflow.
- Four new tables have RLS and deny direct client access.
- Both database functions deny client execution.
- Three EXPLAIN plans were captured; no extra performance indexes added.
- Dependency audit reported zero vulnerabilities.
- Final credential isolation and Gitleaks history/file scans passed; zero potential secret findings.

## Commit attribution

Implementation commit: ad1ac87258c29c72364f90c96f5494668b869ff9
The completed log and evidence will be included in the Lab 6 PR.

## CI loading-state test follow-up

The initial CI run passed six browser tests but found zero status
elements in the pending-response test. The revised test establishes
a loaded page, holds one sponsor refresh request, and verifies that
the original status element remains mounted during loading and recovery.

All seven browser tests passed locally after this change.
The follow-up CI run remains pending.

## Production-mode CI verification

Development-server CI runs produced varying browser assertion timeouts.
The underlying cause was not established from those logs.

CI now starts the built standalone production server using
npm run start:lab6. Local verification on port 3003 passed all 22
HTTP/PostgreSQL checks and all seven browser tests. Test assertions
and sponsor eligibility rules were preserved.

The launcher loads ignored server configuration at runtime and copies
the required static/public assets into the standalone directory.
CI retains browser failure diagnostics if a subsequent run fails.

The local class configuration remains isolated from hosted deployment.
The updated CI result is pending at the time of this note.
