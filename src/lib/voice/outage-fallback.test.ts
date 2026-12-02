import { describe, expect, it } from "vitest";

import {
  buildProviderOutageTwiml,
  buildVoicemailCompleteTwiml,
  buildVoicemailConsentTwiml,
} from "./outage-fallback";

const AUDIO = "https://media.example.com/voice/offline.wav";
const CONSENT = "https://voice.example.com/api/voice/voicemail/consent";
const COMPLETE = "https://voice.example.com/api/voice/voicemail/complete";

describe("provider outage fallback TwiML", () => {
  it("plays offline audio before asking for explicit voicemail consent", () => {
    const xml = buildProviderOutageTwiml(AUDIO, CONSENT);

    expect(xml).toContain(`<Play>${AUDIO}</Play>`);
    expect(xml.indexOf("<Play>")).toBeLessThan(xml.indexOf("<Gather"));
    expect(xml).toContain(`action="${CONSENT}"`);
    expect(xml).toContain('method="POST"');
    expect(xml).toContain('input="dtmf"');
    expect(xml).toContain('numDigits="1"');
    expect(xml).toContain("recorded voicemail, press 1");
    expect(xml).toContain("<Hangup/>");
    expect(xml).not.toContain("<Record");
    expect(xml).not.toContain("<Connect");
    expect(xml).not.toContain("<Stream");
  });

  it.each([
    "http://media.example.com/offline.wav",
    "https://user:password@media.example.com/offline.wav",
    "https://media.example.com/offline.wav#fragment",
    "not-a-url",
  ])("rejects invalid audio configuration: %s", (url) => {
    expect(() => buildProviderOutageTwiml(url, CONSENT)).toThrow();
  });

  it("rejects an insecure consent callback", () => {
    expect(() => buildProviderOutageTwiml(
      AUDIO,
      "http://voice.example.com/consent",
    )).toThrow();
  });

  it("records only after explicit acceptance, with a bounded duration", () => {
    const xml = buildVoicemailConsentTwiml("1", COMPLETE);

    expect(xml).toContain("<Record");
    expect(xml).toContain(`action="${COMPLETE}"`);
    expect(xml).toContain('method="POST"');
    expect(xml).toContain('maxLength="60"');
    expect(xml).toContain('timeout="5"');
    expect(xml).toContain('finishOnKey="#"');
    expect(xml).toContain('playBeep="true"');
    expect(xml).toContain('transcribe="false"');
  });

  it.each([undefined, "", "0", "2", "11", "<Record/>"])(
    "does not record without acceptance: %s",
    (digits) => {
      const xml = buildVoicemailConsentTwiml(digits, COMPLETE);

      expect(xml).not.toContain("<Record");
      expect(xml).toContain("No voicemail will be recorded.");
      expect(xml).toContain("<Hangup/>");
    },
  );

  it("rejects an insecure recording completion callback", () => {
    expect(() => buildVoicemailConsentTwiml(
      "1",
      "http://voice.example.com/complete",
    )).toThrow();
  });

  it("ends the completed flow without starting another recording", () => {
    const xml = buildVoicemailCompleteTwiml();

    expect(xml).toContain("Thank you. Goodbye.");
    expect(xml).toContain("<Hangup/>");
    expect(xml).not.toContain("<Record");
    expect(xml).not.toContain("<Redirect");
  });
});
