# Technical Implementation

Author: Citlaly Juarez

Branch: lab/technical-implementation

## Scope and architecture

This academic demonstration extends the existing Next.js application.
Next.js Route Handlers provide the API instead of introducing Express.
React provides the interface, PostgreSQL stores the isolated demonstration
catalog, and Redis supports rate limiting.

The production-mode Docker stack includes NGINX, standalone Next.js,
PostgreSQL, and Redis. The development stack supports source mounts
and hot reload, with separate credentials and persistent volumes.

These local results do not establish that hosted Vercel or Supabase
deployments have the same implementation or controls.

## Assignment mapping

| Requirement | Implementation and evidence |
| --- | --- |
| Four-week plan | [Proposed implementation sequence](docs/technical/IMPLEMENTATION_PLAN.md); not a claim that four weeks elapsed |
| Shared contracts | Strict Zod property, sponsor, and filter schemas with inferred TypeScript types |
| Catalog endpoints | Properties, sponsors, and filters APIs with runtime validation |
| Health and persistence | [Database outage/recovery and persistence evidence](docs/evidence/technical/foundations.json) |
| Development workflow | [State-preserving hot reload](docs/evidence/technical/hot-reload-tests.txt) |
| Semantic components | Named property articles, conditional heading links, sponsor aside, labels, and independent favorites |
| Connected search | Validated parameterized queries, debounce, query URLs, and history restoration |
| Persistent favorites | Validated localStorage, cross-tab updates, and memory fallback |
| Live announcements | Persistent results status and favorites-limit region with browser coverage |
| Component testing | Vitest and React Testing Library |
| Dual AI review | [ChatGPT and Gemini review summary](docs/technical/AI_REVIEW.md) |
| Docker audits | [Lighthouse and axe results](docs/evidence/technical/audits/summary.json) |
| Pull-request CI | .github/workflows/technical-quality.yml |

## Verified results

- 107 unit/component tests passed.
- 22 production-mode Chromium browser tests passed.
- Development hot-reload test passed.
- ESLint and TypeScript checks passed.
- npm audit reported zero vulnerabilities in the saved run.
- Lighthouse desktop: Performance 97, Accessibility 100,
  Best Practices 78, SEO 100.
- axe CLI reported zero violations on the audited page.
- Docker audits completed using the invoking user's UID/GID.

These results apply to the recorded test conditions, not every device,
assistive technology, or deployment.

## Adaptations and limitations

Existing numeric property IDs and formatted display-price contracts
were retained. No unsupported property facts or detail destinations
were invented. Detail links appear only when supplied; seed listings
omit them. Sponsor content remains explicitly identified as demonstration
content.

Vitest provides the test runner instead of adding Jest. No modal dialogs
exist, so modal focus trapping is not applicable.

The local HTTP target failed the Lighthouse HTTPS and HTTP-to-HTTPS
redirect checks. Public deployment requires HTTPS termination and
redirect verification. These controls were not verified on a hosted site.

The student reported passing keyboard navigation, a VoiceOver search
result announcement, layout at 375 px, and favorite persistence after
refresh. See [manual verification](docs/technical/MANUAL_CHECKS.md).
Additional assistive-technology and visual checks remain outside the
reported manual scope. The new GitHub workflow
must still run on the pull request. No peer approval or production
deployment is claimed.

## Evidence

- [Unit/component tests](docs/evidence/technical/unit-tests.txt)
- [Production browser tests](docs/evidence/technical/production-browser-tests.txt)
- [Dependency audit](docs/evidence/technical/npm-audit.json)
- [Lighthouse HTML](docs/evidence/technical/audits/lighthouse.report.html)
- [Lighthouse JSON](docs/evidence/technical/audits/lighthouse.report.json)
- [axe JSON](docs/evidence/technical/audits/axe.json)
- [Best Practices findings](docs/evidence/technical/audits/best-practices-findings.json)
