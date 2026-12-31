import { statSync } from "node:fs";
import { resolve } from "node:path";
import { getDatabaseHealth } from "@/src/db/health";
import { DatabaseBackupAction } from "./backup-action";
import { BackupStatusPanel } from "./backup-status-panel";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DatabasePage() {
  const health = getDatabaseHealth();
  const path = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db";
  let size = "غير متاح";
  let modified = "غير متاح";
  if (health.exists) {
    try {
      const file = statSync(resolve(path));
      size = formatBytes(file.size);
      modified = file.mtime.toLocaleString("ar");
    } catch { /* Health endpoint remains the source of truth. */ }
  }

  return (
    <main className="dashboard-page">
      <section className="welcome-panel">
        <div>
          <span className="page-eyebrow">DATABASE OPERATIONS</span>
          <h1>مركز عمليات قاعدة البيانات</h1>
          <p>مراقبة جاهزية SQLite وسلامة الملف وحالة الترحيلات والنسخ الاحتياطي. المصادقة معطلة مؤقتًا في بيئة التطوير.</p>
        </div>
        <div className="welcome-symbol" aria-hidden="true"><span>▤</span><i /><b /></div>
      </section>

      <section className="stats-grid" aria-label="حالة قاعدة البيانات">
        <article className="stat-card"><div className="stat-top"><span>حالة الاتصال</span><span className="stat-icon">●</span></div><strong className="stat-status" style={{ color: health.status === "ready" ? "#31b981" : "#e87979" }}>{health.status === "ready" ? "جاهزة" : "غير جاهزة"}</strong><small>محرك SQLite</small></article>
        <article className="stat-card"><div className="stat-top"><span>فحص السلامة</span><span className="stat-icon">✓</span></div><strong className="stat-status">{health.integrity === "ok" ? "سليم" : health.integrity === "failed" ? "فشل" : "غير معروف"}</strong><small>PRAGMA integrity_check</small></article>
        <article className="stat-card"><div className="stat-top"><span>الترحيلات المطبقة</span><span className="stat-icon">↻</span></div><strong>{health.migrations.applied.toLocaleString("ar")} / {health.migrations.total.toLocaleString("ar")}</strong><small>{health.migrations.pending.toLocaleString("ar")} ترحيل معلّق</small></article>
        <article className="stat-card"><div className="stat-top"><span>حجم ملف القاعدة</span><span className="stat-icon">▧</span></div><strong>{size}</strong><small>حجم ملف قاعدة البيانات الرئيسي</small></article>
      </section>

      <section className="module-section">
        <div className="section-title-row"><div><span className="page-eyebrow">DIAGNOSTICS</span><h2>تفاصيل التشغيل</h2></div></div>
        <div className="workspace-grid">
          <article className="workspace-card"><div className="workspace-card-top"><span className="workspace-icon">▤</span><span className="workspace-code">ENGINE</span></div><h3>محرك التخزين</h3><p>SQLite مع تفعيل WAL ومفاتيح العلاقات الخارجية. لا يوجد دعم PostgreSQL أو تبديل مزود قاعدة البيانات.</p></article>
          <article className="workspace-card"><div className="workspace-card-top"><span className="workspace-icon">◷</span><span className="workspace-code">FILE</span></div><h3>ملف قاعدة البيانات</h3><p>آخر تعديل مسجل: {modified}</p><p>المسار مضبوط من خلال SQLITE_DATABASE_PATH ولا يُعرض المسار الفعلي في واجهة المستخدم.</p></article>
          <article className="workspace-card"><div className="workspace-card-top"><span className="workspace-icon">↻</span><span className="workspace-code">MIGRATIONS</span></div><h3>نظام الترحيلات</h3><p>تُطبق الترحيلات المعلقة تلقائيًا عند بدء تشغيل خادم Node.js. أي فشل في الترحيل يمنع بدء الخدمة.</p></article>
          <article className="workspace-card"><div className="workspace-card-top"><span className="workspace-icon">⬡</span><span className="workspace-code">HEALTH API</span></div><h3>واجهة فحص الجاهزية</h3><p>تعرض حالة قاعدة البيانات دون تخزين مؤقت، وتعيد HTTP 503 عند عدم الجاهزية.</p><a className="workspace-link" href="/api/health">فتح نتيجة الفحص ←</a></article>
        </div>
      </section>

      <BackupStatusPanel />
      <DatabaseBackupAction />

      <section className="quick-note">
        <span className="quick-note-icon">!</span>
        <div><strong>متطلبات النسخ الاحتياطي في الإنتاج</strong><p>يجب حفظ مجلد data على وحدة تخزين دائمة في Coolify. لا تنسخ ملف SQLite الرئيسي وحده أثناء وجود كتابات نشطة؛ يجب استخدام آلية SQLite online backup التي تراعي WAL، مع اختبار الاستعادة قبل اعتماد النسخة.</p></div>
      </section>
    </main>
  );
}
