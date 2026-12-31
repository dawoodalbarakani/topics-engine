"use client";

import { useState } from "react";

export function DatabaseBackupAction() {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function downloadBackup() {
    if (!token.trim()) {
      setMessage("أدخل رمز API لتنفيذ النسخ الاحتياطي.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/database/backup", {
        method: "POST",
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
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
      setMessage("تم إنشاء النسخة الاحتياطية وبدء تنزيلها.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="quick-note" style={{ display: "block" }}>
      <strong>إنشاء نسخة احتياطية الآن</strong>
      <p>يُستخدم الرمز في هذا الطلب فقط ولا يُحفظ في المتصفح أو قاعدة البيانات.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
        <input aria-label="API token" type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="TOPICS_API_TOKEN" style={{ minWidth: 220, flex: "1 1 260px", padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)" }} />
        <button type="button" disabled={busy || !token.trim()} onClick={downloadBackup} style={{ padding: "10px 16px", borderRadius: 8, border: 0, cursor: busy ? "wait" : "pointer", background: "var(--primary)", color: "white" }}>{busy ? "جارٍ إنشاء النسخة…" : "تنزيل نسخة SQLite"}</button>
      </div>
      {message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
