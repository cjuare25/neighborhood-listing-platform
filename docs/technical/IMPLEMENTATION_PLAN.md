# Four-Week Technical Implementation Plan

This is the proposed 20-day implementation sequence from the assignment.
It is not a claim that the work took four calendar weeks.
Actual execution results belong in the technical evidence log.

## Architecture adaptation

The existing Next.js application provides both React UI and API Route
Handlers. Shared contracts live in src/lib/contracts and src/types.
A separate Express/Vite rewrite is not required for this implementation.

Development uses Next.js, PostgreSQL, and Redis.
Production-mode testing uses NGINX, standalone Next.js, PostgreSQL, and Redis.

## Planned milestones

| Week | Days | Milestone |
| --- | --- | --- |
| 1 | 1-2 | Development containers, source mounts, networking, and hot reload |
| 1 | 3-4 | Shared contracts, property/sponsor/filter models, seeds, and APIs |
| 1 | 5 | Database readiness, restart recovery, and persistent-volume verification |
| 2 | 6-7 | Responsive layout, design tokens, focus visibility, and contrast |
| 2 | 8 | Semantic property cards and independent favorite controls |
| 2 | 9 | Sponsor landmarks and explicitly labeled search fields |
| 2 | 10 | Component tests for semantics and keyboard behavior |
| 3 | 11-12 | API-connected filters, debouncing, and URL synchronization |
| 3 | 13 | Live result-count announcements |
| 3 | 14 | Loading, empty, network-error, and validation states |
| 3 | 15 | Favorites that survive reload, with unavailable-storage handling |
| 4 | 16-17 | Docker-based Lighthouse and axe audits and remediation |
| 4 | 18 | Actual ChatGPT and Gemini reviews with recorded findings |
| 4 | 19 | Pull-request CI for lint, tests, and Lighthouse checks |
| 4 | 20 | Production build verification, final review, and submission |

Existing security and chaos results are baseline evidence.
New features require current verification before being marked complete.
No Gemini review or human peer review is claimed until it occurs.
