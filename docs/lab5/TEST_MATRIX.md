# Lab 5 Access Test Matrix

These are observed local test results using fictional accounts.
The detailed JSON reports record the executed checks.

| Actor / operation | Expected and observed result |
| --- | --- |
| Anonymous reads properties | Approved rows only |
| Anonymous reads sponsors and associations | Active sponsors; approved-property/active-sponsor links only |
| Anonymous reads profiles or inquiries | Permission denied |
| Anonymous creates/updates/deletes properties | Permission denied |
| Anonymous submits inquiry on approved property | Allowed without returning the private row |
| Inquiry targets draft, pending, or rejected property | Denied |
| Owner reads own draft | Allowed |
| Owner reads another owner's draft or inquiry | No visible rows |
| Owner updates own draft/rejected content | Allowed; updated_at changes |
| Owner updates own approved/pending or another owner's record | Zero affected rows; persisted state unchanged |
| Owner deletes approved/pending or another owner's record | Zero affected rows; persisted state unchanged |
| Owner changes owner_id, created_at, status, or profile role directly | Permission denied |
| Owner inserts another owner's or approved property | Denied |
| Non-owner profile creates property | Denied |
| Owner reads own property's inquiries | Allowed |
| Authenticated admin directly bypasses owner RLS | Denied/no affected rows |
| Authenticated admin directly creates sponsor | Denied |
| Service role changes listing status | Allowed |
| Role downgraded to public | Private listing/inquiry access removed |
| API owner creates listing | Server assigns owner_id and draft |
| API owner edits another owner's or approved/pending listing | Generic HTTP 404; state unchanged |
| API owner injects ownership or status fields | HTTP 400 |
| API administrator approves listing | Allowed after verified identity/profile authorization |
| Invalid JSON, fields, numbers, or identifier | HTTP 400 |
| Wrong content type / oversized body | HTTP 415 / 413 |
| Unapproved origin | HTTP 403 |

Service-role operations intentionally bypass RLS; they are not proof
that an ordinary authenticated user has administrative database access.
