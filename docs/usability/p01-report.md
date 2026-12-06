# Empirical usability testing and traceable issue pipeline

Status: Three participant task attempts documented.
The sponsor destination and phone inquiry goals failed.
The sponsor limitation was addressed and developer-verified.

## Session

- Participant identifier: P01.
- Date: December 5, 2026.
- Reported session start: 9:00 PM; timezone not recorded.
- Device: MacBook.
- Browser: initially reported as "Google"; exact browser/version unconfirmed.
- Method: live moderated testing with written notes; no session recording.
- Consent obtained before testing: yes, confirmed by the moderator.

Original tested deployment:
https://neighborhood-listing-platform-git-lab-voice-fai-37d912-cis-3610.vercel.app/

Fixed deployment:
https://neighborhood-listing-platform-git-fix-14-sponso-5a7cf1-cis-3610.vercel.app/

## Consent statement presented

"Participation is voluntary. I will not record audio, video, or your screen.
I will take written notes and measure task-completion times. Please do not
share student IDs, grades, or other sensitive information. Your report
identifier will be P01. Identifiable notes will remain private; only
de-identified findings will appear in GitHub and the course submission.
You may skip tasks or stop at any time, and request removal of identifiable
notes before submission. I will delete my private identifiable notes after
grading is complete. Do you agree to participate?"

The moderator confirmed reading this statement and obtaining consent.
The statement did not explicitly address automated transcription.
That omission is documented, not retroactively corrected in this quotation.
A clarification must precede additional testing.

Privacy safeguards include using P01, avoiding education records and
sensitive information, and keeping identifiable materials out of GitHub.
These safeguards do not independently establish institutional FERPA compliance.

## Task 1: Listing discovery and filtering

Participant prompt:
"You're considering Pasadena and need at least two bedrooms, with a budget
below $700,000. Find a suitable property and tell me its address and price."

Predefined criteria:
- Identify a qualifying property without assistance within 60 seconds.
- Separately observe use of the city and bedroom filters and search action.
- Stop at 120 seconds if unfinished.

Moderator reference answer:
240 Oak Avenue, Pasadena, $650,000.

Reported observations:
- Start: 9:05 PM.
- Elapsed time: reported 120 seconds; measurement method unconfirmed.
- Moderator reported that an address and price were identified.
- The participant's specific answer was not recorded in the supplied notes.
- Filters used: yes; exact selections were not recorded.
- Assistance: none, clarified by the moderator after the initial notes.
- No hesitation or errors were reported.

Interpretation:
The moderator reported independent completion, but the reported time
exceeded the 60-second target. Exact filter behavior and answer accuracy
cannot be independently established from the supplied notes.

## Task 2: Local sponsor interaction

Participant prompt:
"Imagine you're visiting this neighborhood to view a home.
Find a nearby business you might visit and explore what it offers."

Predefined criteria:
- Independently identify the featured business and follow its destination
  within 60 seconds.
- Record whether useful business information loads.
- Afterwards ask what the participant understood about the business's
  relationship to the website.
- Stop at 120 seconds if unfinished.

Reported observations:
- Start: 9:15 PM.
- Elapsed time: reported 120 seconds; measurement method unconfirmed.
- Business identified: Down to Earth Coffee.
- Participant followed the link without assistance.
- Destination: https://example.com/down-to-earth-coffee
- Destination displayed a documentation-example notice, not business offerings.
- Sponsorship understanding, paraphrased: a local coffee shop sponsored
  the neighborhood.
- Exact link-activation time was not recorded.
- A screenshot supplied after testing confirms the destination notice.
- The screenshot is supporting evidence, not a session recording.

Interpretation:
Independent navigation succeeded. Access to the business's offerings failed.
No real business conversion was established.

## Task 3: Telephony / voice agent flow

Status: Attempted with P01; user goal failed.

Participant prompt:
"You're considering a home with a dog. Call the provided leasing number
to find out whether pets are allowed and whether pet-related fees apply.
Ask a follow-up question if the answer leaves something unclear."

Criteria supplied before the attempt:
- Dial the live Twilio trial number and reach the intended leasing agent.
- Within 180 seconds of connection, complete an initial inquiry and
  follow-up without moderator assistance.
- Receive verified property information, or a clear acknowledgment
  that the policy/fees are unknown and an appropriate next step.

### Consent and recording protocol

The moderator reported obtaining consent before the phone task.

The phone-task consent script supplied before testing was:

"For this phone task, we will not enable audio recording or saved automated
transcription. I will take written notes and measure the call time.
Twilio may retain technical call information such as the caller number,
time, and status. I will not publish those identifiers. Please use fictional
information and do not share student IDs, grades, or sensitive information.
Participation remains voluntary, and you may stop at any time.
Do you agree to continue?"

Before testing, Twilio's Recordings and Transcriptions screens each
displayed an upgrade requirement. Neither feature was enabled for this test.
Session evidence consists of written observations and a technical call-log
screenshot. No independent audit of provider retention is claimed.

### Observed result

- Date/time: December 5, 2026, 22:52:09 PST, shown in the Twilio log.
- Direction: inbound.
- Call duration: 5 seconds, shown in the Twilio log.
- Participant reported hearing no audio.
- The intended leasing agent was not reached.
- P01 could not ask about pets or fees or complete a follow-up.
- Who ended the call was not recorded.
- Moderator assistance during the phone attempt was not recorded.
- Twilio displayed status: Completed.
- Error code: not shown in the supplied log.

Outcome:
The telephone attempt occurred, but the leasing inquiry failed.
The short duration is not a success: reaching the agent and completing
the inquiry were required, not merely ending within the time limit.
No policy answer, multi-turn conversation, or SMS delivery is claimed.

### Technical preflight and interpretation

Before the participant attempt, an empty diagnostic POST to:
https://neighborhood-listing-platform-mauve.vercel.app/api/voice/twilio
returned HTTP 404.

That diagnostic was a separate moderator preflight, not the participant test.
It identifies an unavailable webhook response but does not independently
prove the cause of this specific call outcome without its request details.

Twilio's Completed call status is distinct from completion of the
participant's real estate inquiry.

Reference:
https://help.twilio.com/articles/223132547-What-are-the-Possible-Call-Statuses-and-What-do-They-Mean

## Observation to issue to commit

Observed failure:
The sponsor visit action led P01 to documentation-example content instead
of information about the business.

Observation reference:
Task 2, reported start 9:15 PM. Exact failure timestamp was not recorded.

GitHub issue:
https://github.com/cjuare25/neighborhood-listing-platform/issues/14

Feature branch:
fix/14-sponsor-placeholder

Fix commit:
d0897c5799f2d7754c0b3ece4243928cf4f78c34

Commit URL:
https://github.com/cjuare25/neighborhood-listing-platform/commit/d0897c5799f2d7754c0b3ece4243928cf4f78c34

Pull request:
https://github.com/cjuare25/neighborhood-listing-platform/pull/15

Fix:
Documentation-domain destinations are classified separately.
The banner labels the placement as a demonstration, explains that no
business sponsorship is implied, and replaces the visit link with:
"Demo sponsor — business website unavailable."

This addresses the misleading navigation; it does not supply a working
business destination or establish successful conversion.

## Verification

Local checks reported passing:
- 12 unit tests.
- 3 browser core-flow tests.
- 1 accessibility test.
- ESLint, production build, and Git whitespace checks.

PR #15:
Application quality, database/security, and Vercel checks passed.
Production deployment was skipped for the pull request.

Developer preview inspection:
The supplied screenshot shows the demonstration label, unavailable message,
and absence of the former visit button.

No post-fix participant retest or measured usability improvement is claimed.

The commit also restores an already-applied migration file for CI history
consistency; this restoration did not apply a database migration.

## Limitations and remaining work

- One participant; findings do not establish general usability.
- Timing method, timezone, browser details, and some task actions were not recorded.
- The original website consent wording omitted explicit transcription language; the later phone-task script explicitly addressed saved transcription.
- The live Twilio task was attempted but failed; the intended pet-policy conversation was not reached.
- Screenshots and original notes should be retained as de-identified evidence.

## Individual contribution and AI assistance

Citlaly Juarez moderated the session, supplied observations, created issue #14,
executed the fix and verification commands, and opened PR #15.
ChatGPT assisted with task preparation, interpretation, code, and documentation.
