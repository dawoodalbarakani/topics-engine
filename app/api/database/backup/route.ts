import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isMutationAuthorized, unauthorizedResponse } from "@/src/api/http";
import { createStoredDatabaseBackup } from "@/src/db/backup-history";
import { recordBackupOperation } from "@/src/db/backup-operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const record = await createStoredDatabaseBackup();
    const directory = resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
    const backup = readFileSync(join(directory, record.filename));
    return new Response(new Uint8Array(backup), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.sqlite3",
        "Content-Disposition": `attachment; filename="${record.filename}"`,
        "Content-Length": String(backup.byteLength),
        "Cache-Control": "no-store",
        "X-Backup-SHA256": record.sha256,
      },
    });
  } catch {
    return Response.json({ error: { code: "BACKUP_FAILED", message: "Database backup could not be created" } }, { status: 500 });
  }
}
