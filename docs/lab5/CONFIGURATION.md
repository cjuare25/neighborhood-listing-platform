# Lab 5 Redacted Configuration Notes

## Server variables

| Variable | Purpose | Location |
| --- | --- | --- |
| SUPABASE_URL | Local development API endpoint | Ignored .env.local |
| SUPABASE_PUBLISHABLE_KEY | Project API key used with public or verified-user requests | Ignored .env.local |
| SUPABASE_SERVICE_ROLE_KEY | Privileged administrative requests after server authorization | Ignored .env.local |

The tracked .env.example contains blank values only.
No service credential uses a NEXT_PUBLIC_ prefix.

src/lib/lab5/database.ts imports server-only. Client components import
only shared contracts and call the application API; they do not import
the database module.

## Local safeguards

- .env.local is ignored and owner-readable only.
- .lab5-private is ignored, uses restricted permissions, and is excluded
  from Docker build contexts.
- Fictional account passwords and raw CLI output stay in private storage.
- API verification checks responses for current credential values.
- Build verification checks browser assets and commit-eligible files.
- Gitleaks separately checks fetched Git history and eligible files.
- Reports contain results, not credential values.

## Development profile separation

Next.js automatically loads environment-specific local files.
The earlier Docker development profile contained Redis/container settings
that were not reachable from the host application.

npm run dev:lab5 explicitly uses the existing in-memory rate limiter,
disables the unrelated chaos database mode, and does not trust proxy
identity headers. This is a development launcher. Docker production
hardening is unchanged. Supabase authentication and RLS remain active.

## Authentication and administrative access

The server verifies bearer sessions with Supabase Auth and reads the
protected profile. It does not trust a role supplied in JSON or editable
user metadata. Owner requests retain their user JWT for RLS enforcement.

Only a separately authorized admin operation uses the service credential.
Origin checks supplement authorization; they do not replace it.

## Operational notes

Startup and rebuild helpers target local Supabase explicitly.
They do not push migrations to the hosted project.
An Auth 502 during startup was resolved after PostgreSQL/Auth became ready;
the readiness helper now checks Auth and REST before verification.

Local HTTP is for the private development demonstration.
A hosted rollout needs appropriate HTTPS, secret management, monitoring,
and review of existing data before new constraints are applied.
