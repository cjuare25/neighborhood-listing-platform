# Defensive PostgreSQL and RLS Review

Review the attached schema and proposed migration as a defensive database
engineer. Identify privilege escalation, ownership, validation, and
cascade risks. Propose concrete DDL improvements where warranted.
Give executable tests using placeholders for every credential.

Required behavior:
- Public can read approved properties and active sponsors.
- Owners can create their own drafts and edit/delete only their own
  draft or rejected listings.
- Clients cannot assign roles, transfer ownership, or approve listings.
- Inquiries target approved properties; only the property's owner
  can read its inquiries.
- Administrative changes require separate server-side authorization.

Inspect primary/foreign keys, nullability, checks, timestamps, grants,
policy composition, and cascades. Test anonymous, owner A, owner B,
authenticated admin, and service_role separately.

Distinguish permission errors from successful requests affecting zero
rows. Verify stored state after forbidden updates/deletes.

Preserve existing migration history. The final migration is proposed,
not applied. Do not claim you executed tests or inspected a live database.
