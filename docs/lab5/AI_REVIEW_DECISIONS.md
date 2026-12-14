# Lab 5 AI Review Decisions

## Provenance

ChatGPT inspected the supplied SQL. Gemini reviewed the attached schema
bundle and supplied a static critique, proposed DDL, and tests.
Gemini's exact model version was not recorded.
Neither review establishes successful database execution.

The shared prompt is recorded in AI_PROMPT.md. This document summarizes
useful and rejected suggestions rather than reproducing the full exchange.

| Suggestion | Decision |
| --- | --- |
| Replace timezone('utc', now()) defaults on timestamptz columns with now() | Accepted for session-timezone independence; old migration unchanged. |
| Revoke client status updates | Accepted. Owner requests will modify content only; administrative status changes require server authorization. |
| Reject whitespace-only text and control characters | Accepted with PostgreSQL POSIX character classes. Inquiry messages may contain tabs/newlines, but must contain meaningful text. |
| Recheck owner role for private reads after downgrade | Accepted for private properties and inquiries. Public approved listings remain readable. |
| Restrict approved/pending listing deletion | Already addressed by the proposed Lab 5 policy. |
| Inquiry INSERT RETURNING caveat | Accepted as an implementation constraint: public inquiry submission must not request a private row representation. |
| Add updated_at to every mutable table | Deferred beyond required property CRUD; not treated as an access-control defect. |
| Delete guard for properties with inquiries | Not adopted. Existing cascade behavior remains explicit; approved/pending records cannot be owner-deleted. Administrative lifecycle changes must account for inquiry deletion. |
| Auth-user deletion is a deadlock | Rejected terminology. This is deliberate foreign-key RESTRICT behavior while properties exist. |
| Remove the admin profile role | Not adopted. It is suitable for a verified server-side authorization check; the role alone grants no direct RLS bypass. |
| Treat zero price or nonunique sponsor names as security defects | Not established by requirements. Domain rules and bounded API validation will be documented. |
| Copy generated SQL tests unchanged | Not adopted. Missing-row assertions need explicit row counts or null-safe comparisons; HTTP tests must distinguish permission errors from zero-row results. |

## Verification status

Clean rebuild, 37 RLS checks, 24 application API checks, seven browser
tests, production build, and credential isolation passed. See the
main LAB5_DATABASE.md report for evidence. PR CI remains pending.
