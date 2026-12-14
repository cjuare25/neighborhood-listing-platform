# Lab 5 AI Collaboration Log

## Prompt and supplied context

The defensive-engineering prompt is recorded in AI_PROMPT.md.
GEMINI_SCHEMA_REVIEW_BUNDLE.md preserves the input snapshot:
the existing schema, initial proposed migration, and ER diagram.

The prompt requested inspection of privilege escalation, ownership,
validation, timestamps, grants, cascades, and executable denial tests
using credential placeholders.

## Participants and output

- ChatGPT: initial critique in CHATGPT_REVIEW.md, implementation guidance,
  and interpretation of student-supplied execution results.
- Gemini: student-supplied static critique, proposed DDL, and test examples.
  The exact Gemini model version was not recorded.

Useful and rejected suggestions are recorded in AI_REVIEW_DECISIONS.md.
The original review bundle remains unchanged as an input snapshot.
The final migration includes reviewed changes made afterward.

## Verification

The student executed a clean rebuild, 37 Supabase RLS checks, 24 application
API checks, seven browser tests, and the existing 124-test regression suite.
Credential isolation was checked against browser assets and eligible files.
Separate Git-history scan results are linked from the main lab report.

Gemini did not execute tests or inspect the live database.
Generated tests were not copied as unquestioned proof: verification
explicitly checks zero-row mutations and persisted state.

## Traceability

The feature/database implementation commit versions this log, the prompt,
review decisions, migration, routes, and verification scripts together.
Its commit SHA is available in this file's Git history and the pull request.
The final submission identifies that PR and the student's contribution.
