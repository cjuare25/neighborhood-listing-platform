# Audio-recording refusal recovery

## Configuration reference

- Source: Neighborhood Leasing Assistant v7, system-prompt rule NR-02.
- Tool: handoff_tool, with a single saved-assistant destination and
  All messages context.
- Destination: Nia — No Audio Recording v3.
- Destination assistant ID: f4f72ab8-721c-4ac2-b44d-8281a74f1e86.
- Destination artifact settings: Audio Recording OFF, Video Recording
  OFF, Logging ON, Transcript ON.
- Destination system-prompt rule NR-01 requires truthful acknowledgment,
  continued assistance, and no return to a recorded assistant.
- Source rule requires handoff on recording refusal and prohibits
  claiming recording stopped before successful handoff.

## Observed verification

Vapi web call on December 1, 2026, at approximately 22:11 Pacific.
Displayed call duration: 29 seconds.

- 22:11:15 (+3.27 seconds): caller requested no recording.
- 22:11:19 (+7.08 seconds): handoff marked completed successfully.
- Call assistant list showed source v7 followed by destination v3.
- 22:11:20 (+8.10 seconds): destination acknowledged that audio
  recording was disabled and a text transcript was still retained.
- 22:11:29 (+16.62 seconds): caller asked demonstration office hours.
- 22:11:33 (+20.88 seconds): destination correctly answered
  Monday through Friday, 9:00 AM to 5:00 PM Pacific Time.
- Displayed audio artifact lasted approximately 5–6 seconds.
- Tester played the saved audio and confirmed it excluded the
  destination's "Audio recording is disabled" acknowledgment.

The shorter audio artifact, successful assistant change, playback
confirmation, and later transcript support audio cutoff on handoff
while assistance continued. Exact audio cutoff timing was not measured.

## Scope and limits

Verified for this Vapi web call: caller-triggered no-audio handoff,
acknowledgment, shortened audio artifact, and continued assistance.

This does not erase earlier audio or disable text retention.
There is a delay between the request and handoff.
It does not establish consent before recording begins, immediate
cessation at the first refusal word, or Next.js/Twilio telephone-path
behavior. The live handoff-failure branch remains untested.

## Telephone verification — December 2, 2026

At approximately 00:51 Pacific Time, a 25-second inbound telephone call
used Neighborhood Leasing Assistant v7.

- Caller requested no recording.
- The handoff completed at approximately 00:51:22.
- Nia — No Audio Recording v3 acknowledged disabled audio recording
  and disclosed that a text transcript remains retained.
- The caller asked for demonstration office hours.
- Nia correctly answered Monday through Friday,
  9:00 AM to 5:00 PM Pacific Time.
- The saved audio artifact appeared approximately 5–6 seconds long.
- The tester played it and confirmed that it excluded both the
  acknowledgment and the office-hours conversation.

This supports audio recording cutoff after the assistant handoff
and continued assistance on the Vapi telephone path.

Earlier audio and the text transcript remain retained.
The exact cutoff instant and immediate cutoff upon the initial refusal
were not established. Next.js/Twilio webhook integration remains
unverified.
