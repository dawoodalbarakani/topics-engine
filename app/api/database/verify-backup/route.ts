import { verifyDatabaseBackup } from "@/src/db/backup";
import { recordBackupOperation } from "@/src/db/backup-operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BACKUP_SIZE = 100 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "يرجى اختيار ملف SQLite." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BACKUP_SIZE) {
      return Response.json({ error: "حجم الملف غير صالح. الحد الأقصى 100 ميجابايت." }, { status: 413 });
    }
    const startedAt = Date.now();\n    const result = await verifyDatabaseBackup(Buffer.from(await file.arrayBuffer()));\n    recordBackupOperation({ kind: "verify", status: result.valid ? "success" : "failure", at: new Date().toISOString(), durationMs: Date.now() - startedAt, message: result.message });
    return Response.json(result, { status: result.valid ? 200 : 422, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "تعذر فحص ملف النسخة الاحتياطية." }, { status: 500 });
  }
}
