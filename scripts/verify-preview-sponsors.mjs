import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

try {
  const bypass = execFileSync("pbpaste", { encoding: "utf8" }).trim();
  const secret = process.env.VOICE_TOOL_SECRET;

  assert.match(bypass, /^[0-9a-f]{32}$/, "Clipboard must contain the bypass secret.");
  assert.ok(secret?.length >= 32, "VOICE_TOOL_SECRET is missing.");

  const endpoint =
    "https://neighborhood-listing-platform-git-lab-voice-fai-37d912-cis-3610.vercel.app/api/tools/sponsor";

  async function send(authenticated) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-protection-bypass": bypass,
        ...(authenticated
          ? { authorization: `Bearer ${secret}` }
          : {}),
      },
      body: JSON.stringify({
        propertyId: "a6100000-0000-4000-8000-000000000001",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    console.log(
      authenticated ? "Authenticated:" : "Bypass only:",
      `HTTP ${response.status}`,
    );
    assert.ok(
      response.headers.get("content-type")?.includes("application/json"),
      "Expected JSON; deployment protection may still be blocking access.",
    );
    return { status: response.status, body: await response.json() };
  }

  console.log("Verification time:", new Date().toISOString());

  const denied = await send(false);
  assert.equal(denied.status, 401);
  assert.equal(denied.body.code, "UNAUTHORIZED");
  console.log("PASS: Bypass works; endpoint authentication remains enforced.");

  const accepted = await send(true);
  assert.equal(accepted.status, 200);
  assert.ok(Array.isArray(accepted.body.sponsors));
  console.log("PASS: Deployed sponsor lookup succeeded.");
  console.log("Sponsor count:", accepted.body.sponsors.length);
} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
}
