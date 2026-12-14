export function checkApiOrigin(
  request: Request,
  frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000",
) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    Vary: "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
  });

  function reject(message: string, status = 403) {
    return {
      headers,
      response: Response.json({ error: message }, { status, headers }),
    };
  }

  try {
    const configured = new URL(frontendUrl);
    if (
      !["http:", "https:"].includes(configured.protocol)
      || configured.origin !== frontendUrl
    ) {
      return reject("API origin configuration is unavailable.", 503);
    }
  } catch {
    return reject("API origin configuration is unavailable.", 503);
  }

  const origin = request.headers.get("origin");
  if (origin !== null && origin !== frontendUrl) {
    return reject("Origin is not allowed.");
  }

  if (origin !== null) {
    headers.set("Access-Control-Allow-Origin", frontendUrl);
  }

  if (request.method === "OPTIONS") {
    const method = request.headers.get("access-control-request-method");
    const requestedHeaders = (
      request.headers.get("access-control-request-headers") ?? ""
    ).split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);

    if (method && !["GET", "HEAD"].includes(method)) {
      return reject("Requested method is not allowed.");
    }

    if (requestedHeaders.some(
      (name) => !["content-type", "authorization"].includes(name),
    )) {
      return reject("Requested headers are not allowed.");
    }

    headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }

  return { headers, response: null };
}
