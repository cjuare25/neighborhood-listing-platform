# Applied AppSec and WCAG 2.1 AA Audit

Author: Citlaly Juarez

Branch: feature/appsec-wcag-audit

## Scope and evidence boundaries

This is a scoped audit of the team's active neighborhood-listing codebase. Security write/denial tests used fictional records in the isolated local Supabase project. No production customer records were modified.

Source base before the contrast remediation: `5e7613877b61171277232e9b904b20745d8273bc`.

Test target: `http://127.0.0.1:3003`; Next.js 16.4.5; Node.js v24.22.2.

The application runs a standalone production build with the local class configuration. The rate counter is in memory; Redis is disabled by this launcher. Local Supabase supplies the UUID properties/profiles models. The homepage's class catalog must not be confused with the Supabase-backed Lab 5 and Lab 6 routes.

No public deployment URL was resolved from the repository deployment inventory. Public deployment behavior, TLS configuration, and edge controls were not verified.

The inspected public tables are profiles, properties, sponsors, property_sponsors, and inquiries. All five have RLS enabled. Denial tests below concentrate on properties; this does not certify every policy combination on every table.

OWASP identifiers use the 2025 edition. Accessibility checks use WCAG 2.1 Level A/AA criteria. This report is not a complete penetration test or full-site WCAG conformance certification.

Supporting records: `docs/evidence/appsec-wcag/environment.json`, `database-policies.json`, `source-snapshot.md`, and `source-manifest.json` in that evidence directory.

## Part A: Five OWASP security audits

### A01:2025 — Broken Access Control / BOLA

**1. Target asset and route:** `PATCH /api/lab5/properties/[id]`, `public.properties`, and the authenticated user's `public.profiles` role.

**2. Attack vector:** A caller substitutes another owner's property UUID, sends a write without authentication, or adds an approval field to elevate privileges.

**3. Implemented control:** verifiedActor validates the session with Supabase Auth and reads the current profile role. Owner writes use the user's token, ownership/status filters, and RLS. Admin service access is selected only after server-side role authorization. Owner schemas reject status assignment.

Source: `src/lib/lab5/database.ts`, starting at line 114.

```tsx
export async function verifiedActor(request: Request): Promise<Actor> {
  const match = /^Bearer ([^\s]+)$/i.exec(
    request.headers.get("authorization") ?? "",
  );
  if (!match || match[1].length > 8000) {
    throw new Lab5Error(401, "A valid user session is required.");
  }

  const token = match[1];
  const identity = z.object({ id: propertyIdSchema }).parse(
    await upstream("/auth/v1/user", { token }),
  );
```

Source: `src/lib/lab5/database.ts`, starting at line 173.

```tsx
const params: Record<string, string> = { id: "eq." + id };
  if (!admin) {
    params.owner_id = "eq." + actor.id;
    params.status = "in.(draft,rejected)";
  }
```

Actual database UPDATE policy predicate:

```sql
((owner_id = ( SELECT auth.uid() AS uid)) AND (status = ANY (ARRAY['draft'::text, 'rejected'::text])) AND (EXISTS ( SELECT 1
   FROM profiles profile
  WHERE ((profile.id = ( SELECT auth.uid() AS uid)) AND (profile.role = 'property_owner'::text)))))
```

The captured WITH CHECK predicate is also recorded in `database-policies.json`.

**4. Safe test method:** Run `python3 scripts/audit/verify-security.py`. It signs in a fictional owner using ignored local fixtures, attempts cross-owner writes through both the application and PostgREST, and compares the stored records before and after. Tokens are not printed.

**5. Verification evidence:**

```text
PASS: Anonymous listing modification is rejected — HTTP 401 {"error": "A valid user session is required."}
PASS: Owner cannot modify another owner's draft — HTTP 404 {"error": "Listing was not found or is not editable."}
PASS: Direct RLS update affects zero other-owner rows — HTTP 200 []
PASS: Owner cannot self-approve through the application — HTTP 400 {"error": "Invalid property fields."}
```

**6. Residual risk:** These tests cover selected owner/anonymous cases, not all administrative or account-compromise scenarios. service_role bypasses RLS by design, so server authorization and credential protection remain essential. HTTP 404 deliberately combines missing and non-editable records. The direct RLS denial returned HTTP 200 with an empty array: zero rows were modified; it was not an HTTP 403.

### A02:2025 — Security Misconfiguration

**1. Target asset and route:** `src/lib/security/cors.ts`, `next.config.ts`, the Lab 5 API, and application HTTP responses.

**2. Attack vector:** A malicious browser origin attempts to use an API route; missing browser headers could also permit framing or content-type interpretation risks.

**3. Implemented control:** The origin helper rejects an explicitly unapproved Origin. Responses include nosniff, DENY, and a CSP frame-ancestors restriction; the X-Powered-By header is disabled. Known errors return controlled messages.

Source: `src/lib/security/cors.ts`, starting at line 29.

```tsx
const origin = request.headers.get("origin");
  if (origin !== null && origin !== frontendUrl) {
    return reject("Origin is not allowed.");
  }

  if (origin !== null) {
    headers.set("Access-Control-Allow-Origin", frontendUrl);
  }
```

Source: `next.config.ts`, starting at line 14.

```tsx
key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
          },
        ],
      },
      {
        source: "/api/lab6/click",
```

**4. Safe test method:** Run `python3 scripts/audit/verify-security.py`. It sends an unapproved Origin to the local read route and inspects a HEAD response. The test does not depend on changing production configuration.

**5. Verification evidence:**

```text
PASS: Unapproved browser origin is rejected — HTTP 403 {"error": "Origin is not allowed."}
PASS: Security headers are present on the application — HTTP 200 null

Captured headers:
{
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "content-security-policy": "base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
  "cache-control": "s-maxage=31536000"
}
```

**6. Residual risk:** CORS is not authentication: non-browser callers can omit Origin. Header presence alone does not prove every browser enforcement scenario. The CSP is limited and has no script-src policy. HTTPS/HSTS and any public deployment proxy configuration were not assessed by these local HTTP tests.

### A04:2025 — Cryptographic Failures / Insecure Secrets

**1. Target asset and route:** Server-only database configuration, `.env.local`, ignored local credentials, built client assets, and commit-eligible files/history.

**2. Attack vector:** An attacker reads public JavaScript or repository history looking for a service-role credential that could bypass database RLS.

**3. Implemented control:** Database modules import server-only and read unprefixed server environment variables. Owner requests use user credentials rather than the service role. Configuration is ignored by Git, and exact-value plus pattern-based scans check for exposure.

Source: `src/lib/lab5/database.ts`, starting at line 1.

```tsx
import "server-only";
```

Source: `src/lib/lab5/database.ts`, starting at line 29.

```tsx
function settings() {
  try {
    const raw = process.env.SUPABASE_URL ?? "";
    const url = new URL(raw);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(local && url.protocol === "http:"))
      || url.username || url.password || url.search || url.hash
      || url.pathname !== "/"
    ) throw new Error();

    const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!key || key === serviceKey) throw new Error();

    return { url: url.origin, key, serviceKey };
  } catch {
    throw new Lab5Error(503, "Database configuration is unavailable.");
```

**4. Safe test method:** Run `python3 scripts/lab5/verify-secret-hygiene.py` and `python3 scripts/security/scan-secrets.py`. These safely simulate the information-exposure side of an attack by inspecting assets and files; they do not publish or exfiltrate credentials.

**5. Verification evidence:**

```text
{
  "tested_at_utc": "2026-12-20T06:37:34.295331+00:00",
  "passed": true,
  "scope": "Exact current local credential/password values",
  "client_files_checked": 28,
  "commit_eligible_files_checked": 322,
  "private_configuration_ignored": true,
  "private_configuration_tracked": false,
  "private_directory_excluded_from_docker_context": true,
  "configuration_example_values_blank": true,
  "credential_values_in_client_assets": false,
  "credential_values_in_commit_eligible_files": false,
  "credential_values_recorded_in_report": false,
  "history_pattern_scan": "Performed separately with Gitleaks"
}

Sanitized history/file scan:
{
  "tested_at_utc": "2026-12-20T06:37:53.670332+00:00",
  "scanner": "zricethezav/gitleaks:v8.30.1",
  "secret_values_in_report": false,
  "scans": [
    {
      "scope": "fetched-git-history",
      "scanner_exit_code": 0,
      "finding_count": 0,
      "findings": []
    },
    {
      "scope": "commit-eligible-files",
      "scanner_exit_code": 0,
      "finding_count": 0,
      "findings": []
    }
  ],
  "potential_findings": 0
}
```

**6. Residual risk:** Exact-value checks cover the current local credentials and fictional passwords; pattern scanning can miss unknown or transformed secrets. Ignored files remain readable to authorized workspace users. Local HTTP and development credentials are not evidence of secure hosted TLS, encryption at rest, or credential-rotation operations.

### A05:2025 — Injection

**1. Target asset and route:** Lab 5 PATCH route identifiers and JSON fields, particularly price, and the properties PostgREST request construction.

**2. Attack vector:** A caller inserts SQL-like text into a UUID or numeric field, or supplies an operator-shaped object where a number is required.

**3. Implemented control:** Zod enforces UUIDs and bounded numeric fields. Strict object schemas reject unexpected fields. The application constructs structured PostgREST parameters and JSON bodies rather than concatenating these values into SQL statements.

Source: `src/lib/lab5/contracts.ts`, starting at line 8.

```tsx
const fields = {
  address,
  price: z.number().min(0).max(100_000_000).multipleOf(0.01),
  bedrooms: z.number().int().min(0).max(100),
  bathrooms: z.number().min(0).max(99.9).multipleOf(0.1),
  square_feet: z.number().int().min(1).max(1_000_000),
};
```

Source: `src/lib/lab5/contracts.ts`, starting at line 16.

```tsx
export const propertyIdSchema = z.string().uuid();

export const createPropertySchema = z.object(fields).strict();

export const ownerPatchSchema = z.object(fields).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "Supply at least one editable field.",
```

Source: `src/lib/lab5/database.ts`, starting at line 108.

```tsx
function propertyPath(params: Record<string, string>) {
  return "/rest/v1/properties?" + new URLSearchParams({
    select: columns, ...params,
  }).toString();
}
```

**4. Safe test method:** Run `python3 scripts/audit/verify-security.py`. With a fictional owner session it submits price="0 OR 1=1", price={"$gt":0}, and a SQL-like property identifier. It checks that the fictional row remains unchanged.

**5. Verification evidence:**

```text
PASS: SQL-like text is rejected in numeric price — HTTP 400 {"error": "Invalid property fields."}
PASS: Object payload is rejected in numeric price — HTTP 400 {"error": "Invalid property fields."}
PASS: SQL-like identifier is rejected before database access — HTTP 400 {"error": "Invalid property identifier."}
```

**6. Residual risk:** These tests establish rejection on the selected typed input channels. They do not prove the absence of injection throughout the application. Ordinary free-text fields still require safe handling at every future query, rendering, or external-tool boundary. No prompt-injection or unimplemented voice-route protection is claimed.

### A06:2025 — Insecure Design / Request Rate Limiting

**1. Target asset and route:** `src/lib/security/rate-limit.ts` as called by `/api/lab6/match` and other protected API helpers.

**2. Attack vector:** A caller repeatedly sends requests to consume resources, potentially changing untrusted proxy headers to seek additional quotas.

**3. Implemented control:** The limiter uses a fixed 100-request window lasting 15 minutes. With TRUST_PROXY=false, caller-supplied X-Real-IP is ignored. Excess requests receive HTTP 429 and Retry-After. The hardened configuration requires Redis, but this audit exercised the local in-memory implementation.

Source: `src/lib/security/rate-limit.ts`, starting at line 5.

```tsx
const LIMIT = 100;
const WINDOW_MS = 15 * 60 * 1000;
```

Source: `src/lib/security/rate-limit.ts`, starting at line 35.

```tsx
export function clientIdentity(request: Request, trustProxy = false) {
  // Enable only behind a private proxy that replaces X-Real-IP.
  const address = trustProxy ? request.headers.get("x-real-ip") : null;
  return address && isIP(address) ? address : "untrusted-client";
}
```

Source: `src/lib/security/rate-limit.ts`, starting at line 114.

```tsx
if (result.count > LIMIT) {
      headers.set(
        "Retry-After",
        String(Math.max(1, Math.ceil(result.remainingMs / 1000))),
      );
      return Response.json(
        { error: "Too many requests. Please retry later." },
        { status: 429, headers },
      );
    }

    return null;
  } catch {
    return Response.json(
```

**4. Safe test method:** Run `python3 scripts/audit/verify-rate-limit.py`. It starts a separate local production-runtime process on port 3004, sends 102 sequential invalid-context requests, and stops that process. Invalid UUIDs prevent database access. The normal port-3003 audit app is not exhausted.

**5. Verification evidence:**

```text
{"request_number": 1, "http_status": 400, "headers": {"x-ratelimit-limit": "100", "x-ratelimit-remaining": "99"}, "response": {"error": "Invalid sponsor context."}}
{"request_number": 100, "http_status": 400, "headers": {"x-ratelimit-limit": "100", "x-ratelimit-remaining": "0"}, "response": {"error": "Invalid sponsor context."}}
{"request_number": 101, "http_status": 429, "headers": {"retry-after": "900", "x-ratelimit-limit": "100", "x-ratelimit-remaining": "0"}, "response": {"error": "Too many requests. Please retry later."}}
{"request_number": 102, "http_status": 429, "headers": {"retry-after": "900", "x-ratelimit-limit": "100", "x-ratelimit-remaining": "0"}, "response": {"error": "Too many requests. Please retry later."}}
PASS: requests 101 and 102 returned HTTP 429.
PASS: changing untrusted X-Real-IP did not bypass the shared quota.
Temporary server stopped; port 3003 was not restarted.
```

**6. Residual risk:** The local counter resets on restart and is not shared across replicas. Untrusted clients share a bucket, so one caller can deny service to others by consuming it. Fixed-window boundaries permit bursts. This is not volumetric DDoS protection, and Redis/proxy behavior was not exercised by this test.

## Part B: Five WCAG 2.1 A/AA accessibility audits

### 1.1.1 Non-text Content — Level A

**1. Target UI component:** `src/components/PropertyCard.tsx`, including its failed-image fallback.

**2. User barrier:** A person who cannot see a property photograph loses its information if it has no useful text alternative. An image-loading failure can also remove information unless the fallback is named.

**3. Implemented control:** Images use property.imageAlt. Failed images become a named role=img fallback. The fallback's decorative SVG and visible duplicate label are hidden from assistive technology.

Source: `src/components/PropertyCard.tsx`, starting at line 25.

```tsx
role="img"
            aria-label={`Property photo unavailable. ${property.imageAlt}`}
            className="relative flex h-full w-full items-center justify-center"
          >
```

Source: `src/components/PropertyCard.tsx`, starting at line 46.

```tsx
<Image
            src={property.imageUrl}
            alt={property.imageAlt}
            width={1280}
            height={720}
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="h-full w-full object-cover"
            onError={() => setFailedImageUrl(property.imageUrl)}
          />
        )}
```

**4. Safe verification test:** Run `node scripts/audit/verify-interactions.cjs`. It checks three rendered alternatives, blocks image requests to trigger all three fallbacks, verifies their accessible labels, and runs image-alt/role-img-alt Axe rules. See image-fallback.png.

**5. Diagnostic evidence:**

```text
PASS: 1.1.1 Property images and failed-image alternatives

{
  "alternatives": [
    "Illustrative single-story house with an orange tile roof.",
    "Illustrative single-story house with an orange tile roof.",
    "Illustrative single-story house with an orange tile roof."
  ],
  "normal": {
    "report": "image-alternatives-axe.json",
    "violation_count": 0,
    "incomplete_rule_count": 0
  },
  "failed": {
    "report": "image-fallback-axe.json",
    "violation_count": 0,
    "incomplete_rule_count": 0
  }
}
```

**6. Residual risk:** Nonempty alternatives can still be inaccurate, repetitive, or unhelpful. A person must evaluate whether descriptions match the actual images and buying context. This targeted fallback test does not establish descriptive quality for every sponsor or future image.

### 1.4.3 Contrast (Minimum) — Level AA

**1. Target UI component:** `src/app/lab6/page.tsx`, its heading and introduction, and the inherited theme in `src/app/globals.css`.

**2. User barrier:** In dark mode, the heading and paragraph inherited a dark background while retaining dark text. The measured ratios were 1.11:1 for the large heading and 1.91:1 for normal paragraph text, below the applicable 3:1 and 4.5:1 thresholds.

**3. Implemented control:** The Lab 6 main panel now explicitly pairs bg-white with text-slate-900. Its existing dark heading/paragraph colors therefore have a defined light background, including when the surrounding body follows the operating system's dark preference.

Source: `src/app/lab6/page.tsx`, starting at line 23.

```tsx
<main id="main-content" className="mx-auto max-w-5xl bg-white px-5 py-10 text-slate-900">
      <h1 className="text-3xl font-bold text-slate-900">
        Contextual sponsor matching demonstration
      </h1>
      <p className="mt-4 text-slate-700">
        These properties and sponsors are fictional. Matches use property
        geography and campaign eligibility, without visitor profiling.
```

**4. Safe verification test:** Run `node scripts/audit/scan-accessibility.cjs final` for both pages/themes, and `node scripts/audit/verify-icon-contrast.cjs` for the homepage heart-symbol observations. Initial reports and screenshots remain in a11y-initial; repaired results are in a11y-final.

**5. Diagnostic evidence:**

```text
{
  "initial_lab6_dark_findings": [
    {
      "target": [
        "h1"
      ],
      "diagnostic": "Fix any of the following:\n  Element has insufficient color contrast of 1.11 (foreground color: #0f172b, background color: #0a0a0a, font size: 22.5pt (30px), font weight: bold). Expected contrast ratio of 3:1"
    },
    {
      "target": [
        ".mt-4.text-slate-700"
      ],
      "diagnostic": "Fix any of the following:\n  Element has insufficient color contrast of 1.91 (foreground color: #314158, background color: #0a0a0a, font size: 12.0pt (16px), font weight: normal). Expected contrast ratio of 4.5:1"
    }
  ],
  "final_page_results": [
    {
      "page": "/",
      "theme": "light",
      "axe_violations": 0,
      "incomplete_rules": 1
    },
    {
      "page": "/",
      "theme": "dark",
      "axe_violations": 0,
      "incomplete_rules": 1
    },
    {
      "page": "/lab6",
      "theme": "light",
      "axe_violations": 0,
      "incomplete_rules": 0
    },
    {
      "page": "/lab6",
      "theme": "dark",
      "axe_violations": 0,
      "incomplete_rules": 0
    }
  ],
  "supplemental_icon_samples": 12,
  "minimum_icon_contrast_ratio": 17.8305532523795,
  "supplemental_method": "Computed rendered CSS colors converted to sRGB and evaluated using relative luminance."
}

PASS: all 12 icon/state/theme samples exceed 4.5:1.
Lowest measured ratio: 17.83:1
Saved: docs/evidence/appsec-wcag/icon-contrast.json
```

**6. Residual risk:** The homepage's Axe incomplete results remain incomplete: the tool could not classify the non-text heart glyphs. Supplemental computed color checks found all 12 icon/state/theme combinations above 4.5:1 (minimum 17.83:1), also exceeding the 3:1 non-text threshold. This is separate evidence, not a rewritten Axe pass. Forced colors, future imagery, overlays, and other untested pages still need review.

### 2.1.1 Keyboard — Level A

**1. Target UI component:** `src/app/layout.tsx` skip link and the favorite button in `src/components/PropertyCard.tsx`.

**2. User barrier:** A keyboard-only user can be prevented from reaching content or saving a property when controls require pointer interaction.

**3. Implemented control:** The layout provides a keyboard-visible skip link to main-content. Favorites use native button elements with click handlers, allowing standard keyboard activation without custom pointer-only behavior.

Source: `src/app/layout.tsx`, starting at line 28.

```tsx
href="#main-content"
          className="sr-only rounded bg-white p-3 font-semibold text-blue-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to main content
        </a>
```

Source: `src/components/PropertyCard.tsx`, starting at line 57.

```tsx
<button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
            isFavorite ? "from" : "to"
          } favorites`}
          className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
```

**4. Safe verification test:** Run `node scripts/audit/verify-interactions.cjs`. The browser uses Tab to focus the skip link, Enter to reach its fragment target, subsequent Tab presses to reach the favorite, and Space to toggle and restore the pressed state. JavaScript focus() is not used to substitute for this navigation sequence.

**5. Diagnostic evidence:**

```text
PASS: 2.1.1 Skip link, Tab navigation, and Space activation

{
  "tabs_after_skip_link": 7,
  "space_toggled_and_restored": true,
  "axe": {
    "report": "keyboard-component-axe.json",
    "violation_count": 0,
    "incomplete_rule_count": 1
  }
}
```

**6. Residual risk:** This verifies a representative flow, not every control and navigation path. It does not establish behavior with all browsers or assistive technologies. No modal exists in this tested flow, so no modal focus-trap test is claimed.

### 2.4.7 Focus Visible — Level AA

**1. Target UI component:** The PropertyCard favorite button in `src/components/PropertyCard.tsx`.

**2. User barrier:** A keyboard user can lose their location when the focused button has no visible indication or an indicator is clipped.

**3. Implemented control:** The button applies focus-visible:ring-4, focus-visible:ring-blue-600, and focus-visible:ring-offset-2 rather than relying on its removed default outline.

Source: `src/components/PropertyCard.tsx`, starting at line 60.

```tsx
aria-pressed={isFavorite}
          aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
            isFavorite ? "from" : "to"
          } favorites`}
          className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
```

**4. Safe verification test:** Run `node scripts/audit/verify-interactions.cjs`. It reaches the button using Tab, checks :focus-visible and the changed rendered focus style, captures keyboard-focus.png, and runs component Axe checks.

**5. Diagnostic evidence:**

```text
PASS: 2.4.7 Keyboard focus has a visible-style change

{
  "before": {
    "boxShadow": "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px",
    "outlineStyle": "none"
  },
  "focused": {
    "focusVisible": true,
    "boxShadow": "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(255, 255, 255) 0px 0px 0px 2px, lab(44.0605 29.0279 -86.0352) 0px 0px 0px 6px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px",
    "outlineStyle": "none",
    "outlineWidth": "1px"
  },
  "axe": {
    "report": "focus-component-axe.json",
    "violation_count": 0,
    "incomplete_rule_count": 1
  },
  "limitation": "CSS and screenshot evidence do not prove every clipping or forced-colors scenario."
}
```

**6. Residual risk:** Axe does not prove focus-ring visibility. The automated CSS change and screenshot provide supporting evidence, but clipping, overlapping content, forced-colors behavior, and perceptual clarity across devices still require visual review.

### 4.1.2 Name, Role, Value — Level A

**1. Target UI component:** The native favorite toggle in `src/components/PropertyCard.tsx`.

**2. User barrier:** An unlabeled heart icon or unannounced toggle state can leave a screen-reader user unsure what the control does or whether a property has been saved.

**3. Implemented control:** The native button supplies its role. Its aria-label includes the action and property address, aria-pressed exposes state, and the decorative heart span is aria-hidden.

Source: `src/components/PropertyCard.tsx`, starting at line 57.

```tsx
<button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
            isFavorite ? "from" : "to"
          } favorites`}
          className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
```

**4. Safe verification test:** Run `node scripts/audit/verify-interactions.cjs`. It verifies the Add/Remove accessible names, toggles aria-pressed with Enter, checks the decorative span, restores the initial state, and runs the component Axe checks.

**5. Diagnostic evidence:**

```text
PASS: 4.1.2 Favorite has an accessible name and pressed state

{
  "enter_toggled_and_restored": true,
  "decorative_heart_hidden": true,
  "axe": {
    "report": "control-semantics-axe.json",
    "violation_count": 0,
    "incomplete_rule_count": 1
  }
}
```

**6. Residual risk:** Programmatic semantics do not establish how naturally or clearly the control is announced in VoiceOver/NVDA. No screen-reader session was performed for this audit. Repetitive property names or announcements across a longer results list need usability review.

## Findings and disposition

| Finding | Evidence | Disposition |
| --- | --- | --- |
| Lab 6 dark-mode text contrast | a11y-initial/lab6-dark.json | Fixed with an explicit main-panel background; final scan has zero violations |
| Homepage heart symbols require contrast review | a11y-final/home-light.json and home-dark.json | Supplemental computed-color verification: 12 samples passed; Axe incomplete results retained |
| Shared, per-process request quota | rate-limit.json and rate-limit.ts | Operational limitation retained and disclosed |
| Public deployment not verified | deployment-inventory.json | Outside verified scope; no deployment-wide compliance claim |

## Reproduction and safety

The audit scripts expect a built standalone server on port 3003 and the isolated local Supabase project with the existing fictional Lab 5/Lab 6 fixtures. Preserve those fixtures. Do not reset or reseed a database containing real records.

On a completely fresh local project only, follow the existing Lab 5/Lab 6 setup and fictional seed instructions before running these audit commands:

```bash
python3 scripts/audit/verify-security.py
python3 scripts/audit/verify-rate-limit.py
node scripts/audit/scan-accessibility.cjs final
node scripts/audit/verify-interactions.cjs
node scripts/audit/verify-icon-contrast.cjs
python3 scripts/lab5/verify-secret-hygiene.py
python3 scripts/security/scan-secrets.py
```

The rate test owns and stops a separate port-3004 process. Its invalid-context requests stop before database access. Security write tests use fictional properties, verify unchanged records, and include restoration logic for unexpected writes. Credentials and fictional account passwords are read from ignored storage and are not printed in evidence.

## Interpretation and remaining review

All selected automated checks passed after the contrast remediation. Zero reported Axe violations is not complete WCAG 2.1 AA conformance. The remaining incomplete rules and manual usability limits are described above. Likewise, successful denial tests do not establish that every OWASP risk is eliminated.

No production customer data, public deployment writes, Twilio signature tests, or unimplemented voice endpoint protections are claimed.

## Contribution and assistance

Citlaly Juarez ran the local commands, supplied the terminal results, and assembled the evidence with ChatGPT assistance. ChatGPT proposed the audit scripts and report structure. The original scanner context error was corrected before results were collected. Automated tests and computed-color checks are distinguished from manual testing; no unperformed screen-reader or visual review is represented as complete.

## Standards references

- OWASP Top 10:2025: https://top10.owasp.org/2025/
- WCAG 2.1: https://www.w3.org/TR/WCAG21/
- 1.1.1: https://www.w3.org/TR/WCAG21/#non-text-content
- 1.4.3: https://www.w3.org/TR/WCAG21/#contrast-minimum
- 2.1.1: https://www.w3.org/TR/WCAG21/#keyboard
- 2.4.7: https://www.w3.org/TR/WCAG21/#focus-visible
- 4.1.2: https://www.w3.org/TR/WCAG21/#name-role-value
