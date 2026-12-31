"use client";

import { useEffect, useState } from "react";

type BackupRecord = {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  verified: boolean;
};

type VerificationResult = {
  valid: boolean;
  integrity: "ok" | "failed";
  migrations: { applied: number; required: number; pending: number; unknown: number };
  message: string;
};

export function DatabaseBackupAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);

  async function refreshHistory() {
    try {
      const response = await fetch("/api/database/backups", { cache: "no-store" });
      if (!response.ok) throw new Error("تعذر تحميل سجل النسخ.");
      const result = await response.json() as { backups: BackupRecord[] };
      setBackups(result.backups);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل سجل النسخ.");
    }
  }

  useEffect(() => {\n    fetch("/api/database/backups", { cache: "no-store" })\n      .then(async (response) => {\n        if (!response.ok) throw new Error("تعذر تحميل سجل النسخ.");\n        return await response.json() as { backups: BackupRecord[] };\n      })\n      .then((result) => setBackups(result.backups))\n      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "تعذر تحميل سجل النسخ."));\n  }, []);

  async function downloadBackup() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/database/backup", { method: "POST" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "تعذر إنشاء النسخة الاحتياطية.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "topics-engine-backup.sqlite";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage("تم إنشاء النسخة الاحتياطية وحفظها في سجل النسخ وبدء تنزيلها.");
      await refreshHistory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyBackup() {
    if (!file) return;
    setBusy(true);
    setVerification(null);
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/database/verify-backup", { method: "POST", body: form });
      const result = await response.json() as VerificationResult | { error: string };
      if ("error" in result) throw new Error(result.error);
      setVerification(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر فحص النسخة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="quick-note" style={{ display: "block" }}>
      <strong>النسخ الاحتياطي والتحقق</strong>
      <p>تنزيل نسخة SQLite متسقة، أو فحص نسخة موجودة قبل استخدامها. الحد الأقصى لملف الفحص 100 ميجابايت.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
        <button type="button" disabled={busy} onClick={downloadBackup} style={{ padding: "10px 16px", borderRadius: 8, border: 0, cursor: busy ? "wait" : "pointer", background: "var(--primary)", color: "white" }}>{busy ? "جارٍ التنفيذ…" : "تنزيل نسخة SQLite"}</button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 18 }}>
        <input aria-label="ملف نسخة SQLite" type="file" accept=".sqlite,.sqlite3,.db,application/vnd.sqlite3,application/octet-stream" disabled={busy} onChange={(event) => { setFile(event.target.files?.[0] ?? null); setVerification(null); }} />
        <button type="button" disabled={busy || !file} onClick={verifyBackup} style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid var(--border)", cursor: busy || !file ? "not-allowed" : "pointer", background: "var(--card)", color: "var(--foreground)" }}>فحص النسخة المختارة</button>
      </div>
      <div style={{ marginTop: 22 }}>
        <strong>سجل النسخ المحفوظة</strong>
        {backups.length === 0 ? <p>لا توجد نسخ محفوظة بعد.</p> : (
          <ul style={{ paddingInlineStart: 22 }}>
            {backups.map((backup) => (
              <li key={backup.filename} style={{ marginTop: 10 }}>
                <a className="workspace-link" href={`/api/database/backups/${encodeURIComponent(backup.filename)}`}>{new Date(backup.createdAt).toLocaleString("ar")} · {(backup.sizeBytes / (1024 * 1024)).toFixed(2)} MB · {backup.verified ? "تم التحقق" : "غير متحقق"}</a>
                <small style={{ display: "block", overflowWrap: "anywhere" }}>SHA-256: {backup.sha256}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {verification && (
        <div role="status" aria-live="polite" style={{ marginTop: 12 }}>
          <strong style={{ color: verification.valid ? "#31b981" : "#e87979" }}>{verification.valid ? "النسخة صالحة" : "فشل التحقق"}</strong>
          <p>{verification.message}</p>
          <p>سلامة SQLite: {verification.integrity === "ok" ? "سليم" : "فشل"} · الترحيلات: {verification.migrations.applied} / {verification.migrations.required} · المعلّق: {verification.migrations.pending} · غير المعروف: {verification.migrations.unknown}</p>
        </div>
      )}
      {message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
