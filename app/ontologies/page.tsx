import Link from "next/link";
import { OntologyCreateForm } from "./ontology-create-form";
import { getOntologyService } from "@/src/db/runtime";

export const dynamic = "force-dynamic";

export default function OntologiesPage() {
  const ontologies = getOntologyService().list();
  return (
    <main className="app-shell" dir="rtl">
      <header className="page-topbar">
        <Link href="/" className="brand">Topics Engine</Link>
        <nav><Link href="/">الرئيسية</Link><Link href="/quran/analytics">تحليلات القرآن</Link></nav>
      </header>
      <section className="page-intro">
        <span className="eyebrow">ONTOLOGY MANAGEMENT</span>
        <h1>إدارة الأنطولوجيا</h1>
        <p>أنشئ نماذج مفاهيم مستقلة، عرّف مفردات العلاقات، ثم استكشف العلاقات المسجلة والمستنتجة دون خلطها.</p>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">REGISTERED ONTOLOGIES</span><h2>الأنطولوجيات</h2></div><span className="count">{ontologies.length} أنطولوجيا</span></div>
        {ontologies.length === 0 ? <p className="empty-state">لا توجد أنطولوجيات بعد. أنشئ أول أنطولوجيا لبدء بناء شبكة المفاهيم.</p> : (
          <div className="ontology-list">
            {ontologies.map((ontology) => (
              <Link className="ontology-card" href={`/ontologies/${encodeURIComponent(ontology.id)}`} key={ontology.id}>
                <span className="ontology-card-arrow">←</span>
                <h3>{ontology.name}</h3>
                <code>{ontology.id}</code>
                {ontology.description && <p>{ontology.description}</p>}
                <span className="muted small">آخر تحديث: {new Date(ontology.updatedAt).toLocaleDateString("ar")}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <OntologyCreateForm />
    </main>
  );
}
