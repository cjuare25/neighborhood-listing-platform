import "server-only";

import twilio from "twilio";

import {
  buildProviderOutageTwiml,
  buildVoicemailCompleteTwiml,
  buildVoicemailConsentTwiml,
} from "../../../../../../lib/voice/outage-fallback";
import { verifyTwilioCallback } from "../../../../../../lib/voice/twilio-callback";

export const runtime = "nodejs";

function xml(body: string) {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ step: string }> },
) {
  const { step } = await context.params;
  if (!["fallback", "consent", "complete"].includes(step)) {
    return new Response("Not found", { status: 404 });
  }

  const basePath = "/api/voice/twilio/recovery";
  const verified = await verifyTwilioCallback(
    request,
    `${basePath}/${step}`,
  );
  if (!verified.ok) return verified.response;

  const voicemailEnabled =
    process.env.VOICE_VOICEMAIL_ENABLED === "enabled";
  const consentUrl = new URL(
    `${basePath}/consent`, verified.origin,
  ).href;
  const completionUrl = new URL(
    `${basePath}/complete`, verified.origin,
  ).href;

  if (step === "complete") {
    return xml(buildVoicemailCompleteTwiml());
  }

  if (step === "consent") {
    return xml(buildVoicemailConsentTwiml(
      voicemailEnabled ? verified.params.Digits : undefined,
      completionUrl,
    ));
  }

  const audioUrl = new URL(
    "/voice/provider-unavailable.wav", verified.origin,
  ).href;

  if (voicemailEnabled) {
    return xml(buildProviderOutageTwiml(audioUrl, consentUrl));
  }

  const response = new twilio.twiml.VoiceResponse();
  response.play(audioUrl);
  response.say(
    "Voicemail is not available. Please try again later. Goodbye.",
  );
  response.hangup();
  return xml(response.toString());
}
