"use client";

import { useEffect, useState } from "react";

type Status = {
  backupCount: number;
  totalBytes: number;
  latestAgeMs: number | null;
  invalidOrOrphan: number;
  storage: { totalBytes: number; freeBytes: number; usedBytes: number; usedPercent: number } | null;
  alerts: string[];
  retention: { days: number; maxBackups: number };
  lastOperation: { kind: string; status: string; at: string; message: string } | null;
  operations: Array<{ kind: string; status: string; at: string; durationMs?: number; message: string }>;
};

function bytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(2)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}

function age(value: number | null) {
  if (value === null) return "لا توجد نسخة";
  const hours = Math.floor(value / 3_600_000);
  if (hours < 24) return `منذ ${hours} ساعة`;
  return `منذ ${Math.floor(hours / 24)} يوم`;
}

export function BackupStatusPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/database/backup-status", { cache: "no-store" });
      if (!response.ok) throw new Error("تعذر تحميل مؤشرات النسخ الاحتياطي.");
      setStatus(await response.json() as Status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل الحالة.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetch("/api/database/backup-status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("تعذر تحميل مؤشرات النسخ الاحتياطي.");
        return await response.json() as Status;
      })
      .then(setStatus)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "تعذر تحميل الحالة."));
  }, []);

  return (
    <section className="module-section">
      <div className="section-title-row">
        <div><span className="page-eyebrow">BACKUP OBSERVABILITY</span><h2>مراقبة النسخ الاحتياطي</h2></div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="workspace-link">{loading ? "جارٍ التحديث…" : "تحديث المؤشرات"}</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {status && <>
        {status.alerts.length > 0 && <div role="alert" className="workspace-card" style={{ marginBottom: 14, borderColor: "#d97757" }}>
          <strong>تنبيهات تشغيلية</strong>
          <p>{status.alerts.map((alert) => ({
            backup_stale_or_missing: "النسخة الاحتياطية مفقودة أو قديمة.",
            invalid_or_orphan_backups: "توجد ملفات نسخ غير معتمدة أو يتيمة.",
            backup_volume_space_critical: "مساحة وحدة تخزين النسخ قاربت الامتلاء.",
            last_backup_operation_failed: "آخر عملية نسخ أو تحقق فشلت.",
          }[alert] ?? alert)).join(" ")}</p>
        </div>}
        <div className="stats-grid">
          <article className="stat-card"><div className="stat-top"><span>نسخ صالحة</span><span className="stat-icon">▣</span></div><strong>{status.backupCount.toLocaleString("ar")}</strong><small>ضمن سجل النسخ</small></article>
          <article className="stat-card"><div className="stat-top"><span>إجمالي الحجم</span><span className="stat-icon">▧</span></div><strong>{bytes(status.totalBytes)}</strong><small>حجم النسخ المحفوظة</small></article>
          <article className="stat-card"><div className="stat-top"><span>عمر أحدث نسخة</span><span className="stat-icon">◷</span></div><strong>{age(status.latestAgeMs)}</strong><small>{status.lastOperation ? `آخر عملية: ${new Date(status.lastOperation.at).toLocaleString("ar")}` : "لا توجد عمليات مسجلة"}</small></article>
          <article className="stat-card"><div className="stat-top"><span>ملفات غير معتمدة</span><span className="stat-icon">!</span></div><strong>{status.invalidOrOrphan.toLocaleString("ar")}</strong><small>يتطلب فحصًا يدويًا</small></article>
        </div>
        <div className="workspace-card" style={{ marginTop: 16 }}>
          <h3>سعة وحدة التخزين</h3>
          {status.storage ? <p>المستخدم {bytes(status.storage.usedBytes)} من {bytes(status.storage.totalBytes)} ({status.storage.usedPercent}%) — المتاح {bytes(status.storage.freeBytes)}</p> : <p>إحصاءات نظام الملفات غير متاحة لهذا المسار.</p>}

          <h3>سياسة الاحتفاظ</h3>
          <p>{status.retention.days} يومًا بحد أقصى {status.retention.maxBackups} نسخة. أحدث نسخة صالحة لا تُحذف تلقائيًا.</p>
          <h3>سجل العمليات الأخير</h3>
          {status.operations.length === 0 ? <p>لا توجد عمليات مسجلة حتى الآن.</p> : <ul style={{ paddingInlineStart: 22 }}>
            {status.operations.map((item, index) => <li key={`${item.at}-${index}`} style={{ marginTop: 8 }}>
              <strong style={{ color: item.status === "success" ? "#31b981" : "#e87979" }}>{item.status === "success" ? "نجاح" : "فشل"} · {item.kind}</strong>
              <span> — {new Date(item.at).toLocaleString("ar")} — {item.message}</span>
              {item.durationMs !== undefined && <small> · {item.durationMs} ms</small>}
            </li>)}
          </ul>}
        </div>
      </>}
    </section>
  );
}
