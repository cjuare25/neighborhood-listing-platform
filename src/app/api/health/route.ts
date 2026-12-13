import { checkApiOrigin } from "@/lib/security/cors";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  if (response) return response;

  return Response.json(
    { status: "ok", service: "neighborhood-listing-platform" },
    { status: 200, headers },
  );
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
