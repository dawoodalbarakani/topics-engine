import { isMutationAuthorized, unauthorizedResponse } from "@/src/api/http";
import { createDatabaseBackup } from "@/src/db/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const backup = await createDatabaseBackup();
    const date = new Date().toISOString().replace(/[:.]/g, "-");
    return new Response(new Uint8Array(backup), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.sqlite3",
        "Content-Disposition": `attachment; filename="topics-engine-${date}.sqlite"`,
        "Content-Length": String(backup.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ error: { code: "BACKUP_FAILED", message: "Database backup could not be created" } }, { status: 500 });
  }
}
