import Link from "next/link";

const capabilities = [
  ["إدارة الموضوعات", "سجل موحد للموضوعات ومعرّفات مستقرة."],
  ["التصنيفات الهرمية", "إنشاء تصنيفات متعددة ومستقلة."],
  ["الأنطولوجيا", "نمذجة المفاهيم والأنواع الدلالية."],
  ["العلاقات", "تعريف العلاقات الموجّهة بين الموضوعات."],
  ["تعدد اللغات", "الأسماء والمرادفات والأوصاف بلغات متعددة."],
  ["البحث والاستكشاف", "استكشاف الموضوعات والعلاقات ومصادرها."],
] as const;

export default function Home() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">Topics Engine</Link>
        <nav className="home-nav"><Link href="/ontologies">إدارة الأنطولوجيا</Link><Link href="/quran/analytics">تحليلات القرآن</Link></nav>
        <span className="status">نواة مستقلة · قيد التأسيس</span>
      </header>

      <section className="hero">
        <p className="eyebrow">KNOWLEDGE TOPIC MANAGEMENT</p>
        <h1>محرك مستقل لإدارة الموضوعات والمعرفة</h1>
        <p className="intro">
          منصة قابلة لإعادة الاستخدام لبناء الموضوعات والتصنيفات والأنطولوجيا
          والعلاقات الدلالية، دون الارتباط بمجال معرفي أو تطبيق بعينه.
        </p>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">CORE MODULES</p>
            <h2>مكونات المحرك</h2>
          </div>
          <span className="count">06 وحدات أساسية</span>
        </div>
        <div className="grid">
          {capabilities.map(([title, description], index) => (
            <article className="module" key={title}>
              <span className="module-index">{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>Topics Engine</span>
        <span>Next.js · TypeScript</span>
      </footer>
    </main>
  );
}
