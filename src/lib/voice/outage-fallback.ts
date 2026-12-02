import twilio from "twilio";

function httpsUrl(value: string): string {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash
  ) {
    throw new TypeError("Expected an HTTPS URL without credentials or a fragment.");
  }
  return url.href;
}

export function buildProviderOutageTwiml(
  offlineAudioUrl: string,
  consentActionUrl: string,
): string {
  const audio = httpsUrl(offlineAudioUrl);
  const action = httpsUrl(consentActionUrl);
  const response = new twilio.twiml.VoiceResponse();

  response.play(audio);
  const gather = response.gather({
    input: ["dtmf"],
    numDigits: 1,
    timeout: 5,
    method: "POST",
    action,
  });
  gather.say(
    "To leave a recorded voicemail, press 1. " +
    "Otherwise, hang up. Do not include sensitive information.",
  );
  response.say("No voicemail will be recorded. Goodbye.");
  response.hangup();

  return response.toString();
}

export function buildVoicemailConsentTwiml(
  digits: string | undefined,
  completionActionUrl: string,
): string {
  const response = new twilio.twiml.VoiceResponse();

  if (digits !== "1") {
    response.say("No voicemail will be recorded. Goodbye.");
    response.hangup();
    return response.toString();
  }

  response.say("Please leave your message after the beep.");
  response.record({
    action: httpsUrl(completionActionUrl),
    method: "POST",
    maxLength: 60,
    timeout: 5,
    finishOnKey: "#",
    playBeep: true,
    transcribe: false,
  });
  response.hangup();

  return response.toString();
}

export function buildVoicemailCompleteTwiml(): string {
  const response = new twilio.twiml.VoiceResponse();
  response.say("Thank you. Goodbye.");
  response.hangup();
  return response.toString();
}
