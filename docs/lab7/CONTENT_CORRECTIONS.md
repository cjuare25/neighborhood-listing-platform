# Content corrections and unpublishing

## Authority

For this classroom workflow, repository maintainers with release permission
can withdraw copy or assets. Citlaly Juarez is the recorded human reviewer.
Other team members require their actual repository permissions and
attributable review evidence; membership alone is not publication approval.

## Withdraw incorrect copy

1. Identify the publication ID and preserve its current text, approval,
   source brief, and reason for correction.
2. In a correction branch, change that publication's status to `rejected`
   in `content/lab7/approved/publications.json`. Retain the original record
   and approval fields as history.
3. Record who withdrew it, the UTC time, affected ID, and reason in a new
   document under `docs/lab7/reviews/`. Do not include private information.
4. Run the publication tests and build. Rebuild and redeploy the corrected
   application. Editing repository files alone does not change a running
   standalone build.
5. Verify `/api/lab7/offer` returns unavailable and `/lab7` no longer displays
   the claim. Preserve the HTTP response and screenshot as correction evidence.
6. If a deployment cannot be corrected promptly, the release maintainer must
   remove or disable the affected placement at the deployment layer.

Existing open tabs can retain previously delivered copy until refresh or
the expiry check. No-store prevents normal response reuse but does not
remotely erase an existing document. Coordinate a page refresh during the
classroom correction demonstration.

## Correct and republish

Keep the original AI output. Create a new reviewed copy record and new
review evidence; do not silently rewrite an approved sentence. Re-review
the source facts and any changed dates. Changing the brief invalidates its
previous digest. A new brief version also requires updating the versioned
validation rules in this deliberately narrow classroom implementation.

The approval helper is for the initial empty-collection workflow. It
intentionally refuses to overwrite existing approvals; later corrections
use a reviewed PR and explicit new history.

## Withdraw an image

Remove its active approval entry and update every consumer, including
`src/data/properties.ts`, `src/data/sponsors.ts`, and any affected component.
Use an approved replacement or a dimension-preserving unavailable state.
Remove the withdrawn public file from the deployment if direct access must
also end. Removing a gallery entry alone does not revoke a public URL.

Preserve attribution and history for retained assets. Verify image
alternatives, 16:9 layout, slow/missing-image behavior, and all affected routes
after rebuilding and redeploying.

## Expiration

Offer expiration is computed on the server and client. It does not rewrite
Git records or run a scheduled database job. The exact end timestamp is
excluded. Machine clock errors and throttled background-tab timers remain
operational limitations.
