import { existsSync, readFileSync, resolve } from "node:fs";
import { join } from "node:path";
import { listDatabaseBackups } from "@/src/db/backup-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  if (!/^topics-engine-[\\w.-]+\\.sqlite$/.test(filename)) {
    return Response.json({ error: "اسم النسخة غير صالح." }, { status: 400 });
  }
  const record = listDatabaseBackups().find((backup) => backup.filename === filename);
  if (!record) return Response.json({ error: "النسخة غير موجودة." }, { status: 404 });

  const path = join(resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups"), filename);
  if (!existsSync(path)) return Response.json({ error: "ملف النسخة غير موجود." }, { status: 404 });
  const bytes = readFileSync(path);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "no-store",
      "X-Backup-SHA256": record.sha256,
    },
  });
}
