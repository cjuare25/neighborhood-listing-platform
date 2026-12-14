import "server-only";

import type { z } from "zod";
import { checkApiOrigin } from "@/lib/security/cors";
import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
import { Lab5Error } from "./database";

export async function prepareRequest(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  headers.set("Cache-Control", "private, no-store");
  headers.append("Vary", "Authorization");

  if (response) return { headers, rejection: response };
  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return { headers, rejection: limited };

  if (new URL(request.url).searchParams.size > 0) {
    return {
      headers,
      rejection: Response.json(
        { error: "Query parameters are not supported." },
        { status: 400, headers },
      ),
    };
  }
  return { headers, rejection: null };
}

export async function validatedBody<T>(
  request: Request, schema: z.ZodType<T>,
): Promise<T> {
  const contentType = (request.headers.get("content-type") ?? "")
    .split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new Lab5Error(415, "Use application/json.");
  }
  if (!request.body) throw new Lab5Error(400, "A JSON body is required.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 10_240) {
        await reader.cancel();
        throw new Lab5Error(413, "Request body is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Lab5Error(400, "Provide valid JSON.");
  }

  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Lab5Error(400, "Invalid property fields.");
  }
  return result.data;
}

export function safeError(error: unknown, headers: Headers) {
  if (error instanceof Lab5Error) {
    if (error.status === 401) headers.set("WWW-Authenticate", "Bearer");
    return Response.json(
      { error: error.message }, { status: error.status, headers },
    );
  }
  console.error("lab5.request_unavailable");
  return Response.json(
    { error: "Property service is temporarily unavailable." },
    { status: 503, headers },
  );
}
