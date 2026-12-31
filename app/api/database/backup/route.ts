import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isMutationAuthorized, unauthorizedResponse } from "@/src/api/http";
import { createStoredDatabaseBackup } from "@/src/db/backup-history";
import { recordBackupOperation } from "@/src/db/backup-operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  const startedAt = Date.now();
  try {
    const record = await createStoredDatabaseBackup();
    recordBackupOperation({ kind: "backup", status: "success", at: new Date().toISOString(), durationMs: Date.now() - startedAt, message: "تم إنشاء نسخة احتياطية والتحقق منها.", details: { sizeBytes: record.sizeBytes } });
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
    recordBackupOperation({ kind: "backup", status: "failure", at: new Date().toISOString(), durationMs: Date.now() - startedAt, message: "فشل إنشاء النسخة الاحتياطية." });
    return Response.json({ error: { code: "BACKUP_FAILED", message: "Database backup could not be created" } }, { status: 500 });
  }
}
