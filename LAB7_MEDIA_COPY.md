# Lab 7: Media Pipeline and AI-Assisted Marketing Copy

Author: Citlaly Juarez
Team: E — Echo
Branch: feature/media-copy-pipeline

## Result

The application uses optimized, attributed image derivatives and displays
only approved, current fictional promotional copy. The demonstration is at
`/lab7`; its read-only endpoint is `/api/lab7/offer`.

The source business and offer are fictional. The Brighton storefront photo
does not depict Echo Demo Coffee or establish a real sponsorship.

## Asset pipeline

`scripts/lab7/build-images.mjs` verifies the existing source-image hashes,
creates centered 16:9 crops at 640, 960, and 1280 pixels, and exports WebP
and AVIF versions without EXIF metadata. Twelve derivatives were generated.

The published image records select the human-reviewed 1280px WebP files.
Next.js Image supplies responsive delivery, explicit 1280 by 720 dimensions,
and responsive sizes. AVIF exports are retained as alternatives; the current
UI does not explicitly select those AVIF files.

The original licensed JPEGs remain at their existing public paths for
compatibility. They are not newly downloaded originals. Removing them is
a separate compatibility cleanup after checking all consumers.

See `docs/lab7/ASSET_INVENTORY.json` and
`docs/evidence/lab7/image-build.json` for creators, source links, licenses,
purposes, alternative text, transformations, hashes, and sizes.
Visible attribution and modification notices appear on the homepage and
demonstration gallery. The existing decorative navigation icon retains
empty alt text.

## Facts and approval workflow

- Source brief: `content/lab7/brief.json`
- Raw AI material: `docs/lab7/ai/`
- Approved copy: `content/lab7/approved/publications.json`
- Approved images: `content/lab7/approved/assets.json`
- Human review: `docs/lab7/reviews/human-approval-v1.json`

Reviewer: Citlaly Juarez
Review time, UTC: 2026-12-20T08:09:23.596Z
Selected variant: chatgpt-1

Selected copy:
> Echo Demo Coffee: 10% off drip coffee. Fictional classroom offer.

The approved copy is separate from raw model outputs. A SHA-256 digest binds
it to the reviewed brief. Changing the brief invalidates the old approval.
This digest detects changes; it does not authenticate a reviewer.

Approval authority comes from repository write access and code review.
The local review script records an explicit human attestation, not a
business's legal authorization or a digital signature.

Only one eligible publication may be served. Draft, rejected, expired,
future, malformed, oversized, or stale-brief records are excluded. The API
returns a public projection without the reviewer name or brief digest.
Client responses receive equivalent length/date checks. Start is inclusive;
end is exclusive. A browser timer removes expired copy, with a visibility
check when the tab becomes visible.

The UI shows sponsorship disclosure, fictional/non-redeemable status,
source facts, approval date, and exact UTC offer bounds. The placeholder
destination is not linked.

## Storage and deployment

Lab 7 uses Git-managed content files rather than introducing a new database
table. Existing Supabase schema and migration history are unchanged.
The older `image_assets` table remains provenance history; the new derivative
publication registry is the reviewed content file.

Verification used the local Next.js standalone production server on
127.0.0.1:3003. No public deployment or production database was modified.
Content and asset-registry changes require a new build and deployment.

## Performance comparison

Three mobile Lighthouse runs were retained for each phase using simulated
throttling. Values below are medians.

| Metric | Before | After |
| --- | ---: | ---: |
| Performance score | 93 | 88 |
| LCP, milliseconds | 783.98 | 780.57 |
| CLS | 0 | 0 |
| Transferred page bytes | 405115 | 381435 |

Page weight decreased by 5.85%. The approximately 3 ms LCP difference
does not establish a meaningful improvement. The median overall performance
score decreased; this lab does not claim an overall speedup.

The first baseline run transferred fewer image bytes than the other runs.
Images below the initial viewport and server-side image-cache behavior
limit strict comparability. Browser storage resets between runs, while
server image caches may remain warm. Attribution and a demonstration link
were also added, so this is not a controlled image-format-only experiment.
These are local synthetic measurements, not field performance.

## Verification evidence

- 229 unit/component tests passed, including 52 Lab 7 tests.
- Nine browser/API tests passed.
- Production build and lint passed.
- Browser tests cover disclosure, source facts, override rejection,
  16:9 geometry, delayed image delivery, missing images, delayed copy,
  browser expiration, mobile reflow, and selected automated accessibility.
- Axe reported zero violations in the tested main region.
- Axe incomplete results, if any, remain in `docs/evidence/lab7/axe.json`.

See `docs/evidence/lab7/` for raw measurements, JSON, terminal logs, and
screenshots. Automated checks do not establish complete accessibility
conformance or replace contextual review of image descriptions.

## Corrections, limitations, and contribution

See `docs/lab7/CONTENT_CORRECTIONS.md` for withdrawal authority, steps,
deployment requirements, and the already-open-browser limitation.

Citlaly Juarez executed the implementation, human review, testing,
and evidence collection with AI assistance. No contribution or role rotation
is claimed for another team member without attributable evidence.

AI prompts, useful/rejected output, verification, and the implementation
commit are recorded in `docs/lab7/AI_LOG.md`.

## Docker verification

The initial CI production build failed because the Docker builder did not
copy the newly imported Lab 7 content files. Dockerfile.security and
Dockerfile.dev now explicitly copy the brief and approved-content directory.

The production image built successfully. Seven isolated container checks
passed: health, approved copy, demonstration page, both image hashes,
framework image optimization, and exclusion of raw AI/private files.
The temporary container was stopped afterward; no database credentials
or volumes were supplied.

Evidence: docker-build.txt, docker-runtime.json, and docker-runtime.txt
under docs/evidence/lab7/.
