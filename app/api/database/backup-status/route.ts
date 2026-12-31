import { getBackupOperationsStatus } from "@/src/db/backup-operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(getBackupOperationsStatus(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "تعذر قراءة حالة النسخ الاحتياطي." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
