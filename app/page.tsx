import Link from "next/link";
import { getOntologyService } from "@/src/db/runtime";
import { getDatabaseHealth } from "@/src/db/health";

export const dynamic = "force-dynamic";

const modules = [
  { href: "/ontologies", code: "01", title: "الأنطولوجيا", description: "نمذجة المفاهيم وأنواع العلاقات وبناء الرسم المعرفي.", icon: "◈" },
  { href: "/quran", code: "02", title: "مستكشف القرآن", description: "استعراض السور والآيات والنص العثماني ومراجع الموضوعات.", icon: "۞" },
  { href: "/quran/analytics", code: "03", title: "تحليلات corpus", description: "إحصاءات corpus والتحليل اللفظي والتقارب بين السور.", icon: "▥" },
  { href: "/quran/patterns", code: "04", title: "الأنماط اللفظية", description: "البحث عن التسلسلات اللفظية المتجاورة ومواقع ورودها.", icon: "⌕" },
];

export default function Home() {
  const ontologyCount = getOntologyService().list().length;
  const databaseHealth = getDatabaseHealth();
  return (
    <main className="dashboard-page">
      <section className="welcome-panel">
        <div>
          <span className="page-eyebrow">KNOWLEDGE MANAGEMENT PLATFORM</span>
          <h1>مساحة إدارة المعرفة</h1>
          <p>محرك مستقل لبناء الموضوعات والتصنيفات والأنطولوجيا والعلاقات الدلالية، مع أدوات تحليل corpus قابلة للتوسع.</p>
        </div>
        <div className="welcome-symbol" aria-hidden="true"><span>◈</span><i /><b /></div>
      </section>

      <section className="stats-grid" aria-label="ملخص النظام">
        <article className="stat-card">
          <div className="stat-top"><span>الأنطولوجيا المسجلة</span><span className="stat-icon">◈</span></div>
          <strong>{ontologyCount.toLocaleString("ar")}</strong>
          <small>نماذج معرفية مستقلة</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>السور القرآنية</span><span className="stat-icon">۞</span></div>
          <strong>١١٤</strong>
          <small>ضمن corpus القرآني</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>الآيات</span><span className="stat-icon">⌁</span></div>
          <strong>٦٬٢٣٦</strong>
          <small>نصوص عثمانية مفهرسة</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>قاعدة البيانات</span><span className="stat-icon">▤</span></div>
          <strong className="stat-status" style={{ color: databaseHealth.status === "ready" ? "#31b981" : "#e87979" }}>{databaseHealth.status === "ready" ? "متصل" : "غير جاهز"}</strong>
          <small>{databaseHealth.migrations.applied}/{databaseHealth.migrations.total} ترحيل · SQLite</small>
        </article>
      </section>

      <section className="module-section">
        <div className="section-title-row">
          <div><span className="page-eyebrow">WORKSPACES</span><h2>الوحدات الرئيسية</h2></div>
          <span className="section-hint">اختر وحدة للمتابعة</span>
        </div>
        <div className="workspace-grid">
          {modules.map((module) => (
            <Link href={module.href} className="workspace-card" key={module.code}>
              <div className="workspace-card-top"><span className="workspace-icon">{module.icon}</span><span className="workspace-code">{module.code}</span></div>
              <h3>{module.title}</h3>
              <p>{module.description}</p>
              <span className="workspace-link">فتح الوحدة <b>←</b></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="quick-note">
        <span className="quick-note-icon">✓</span>
        <div><strong>نواة مستقلة وقابلة لإعادة الاستخدام</strong><p>تُفصل البيانات المرجعية عن طبقات العرض والتحليل، وتُحفظ العلاقات المستنتجة منفصلة عن العلاقات المثبتة.</p></div>
      </section>
    </main>
  );
}
