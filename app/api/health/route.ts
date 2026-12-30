import { getDatabaseHealth } from "@/src/db/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const health = getDatabaseHealth();
  return Response.json(health, {
    status: health.status === "ready" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
