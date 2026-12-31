import { listDatabaseBackups } from "@/src/db/backup-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ backups: listDatabaseBackups() }, {
    headers: { "Cache-Control": "no-store" },
  });
}
