# Lab 6 Adversarial AI Review

Act as an adversarial tester for this contextual sponsor-selection
function. Generate boundary cases involving dates, ZIP codes, empty
data, ties, unapproved records, and unsafe URLs.
Do not propose user profiling.

Inspect the attached actual selector, tests, and policy.
For each finding:
- Identify the relevant code and severity.
- Distinguish a reproduced-by-reasoning defect from a possible risk.
- Propose a minimal fix when needed.
- Give a concrete Vitest case with its expected outcome.

Consider:
- Start-inclusive/end-exclusive timestamps and invalid calendar dates.
- Radius boundaries, missing coverage, and synthetic geography.
- Invalid/leading-zero ZIPs.
- NaN, Infinity, missing fields, and unexpected identity fields.
- Conflicting campaign IDs and reordered candidate arrays.
- Hostname tricks, credentials, ports, encoded URLs, and unsafe schemes.
- Nonmutation and deterministic ranking.

The database query, redirect route, and telemetry integration have not
yet been implemented. Identify recommendations for them separately.
Do not claim to have executed code, tests, or a browser.
Use no credentials or private data.
