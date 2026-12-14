# ChatGPT Initial Schema Review

Static inspection only; migration execution and denial tests are pending.

- Retain UUID primary keys and the composite property/sponsor key.
- Preserve column grants preventing client owner_id and timestamp updates.
- Derive ownership from a verified user, never an editable request field.
- Profiles must remain client-read-only to prevent role escalation.
- Restrict approved-listing deletion; the new policy addresses this gap.
- Restrict inquiries to approved listings; the new policy addresses this gap.
- Add server-maintained updated_at and bounded text constraints.
- Inspect existing data before applying new constraints to any hosted project.
- Property deletion cascades inquiries; owner deletion is restricted while
  properties exist. Test and document these consequences.
- Service-role access bypasses RLS and requires server-side authorization.
- Denial tests must inspect affected rows and persisted state, not just HTTP status.
