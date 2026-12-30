import Link from "next/link";
import { notFound } from "next/navigation";
import { getOntologyService } from "@/src/db/runtime";
import type { Ontology } from "@/src/domain/ontology";
import { OntologyWorkspace } from "./ontology-workspace";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export default async function OntologyPage({ params }: Props) {
  const { id } = await params;
  const service = getOntologyService();
  const ontology: Ontology = (() => {
    try { return service.get(id); } catch { notFound(); }
  })();
  const concepts = service.listConcepts(id);
  const relationTypes = service.listRelationTypes(id);
  const graph = service.getGraph(id);

  return (
    <main className="app-shell" dir="rtl">
      <header className="page-topbar">
        <Link href="/" className="brand">Topics Engine</Link>
        <nav><Link href="/ontologies">الأنطولوجيات</Link><Link href="/quran/analytics">تحليلات القرآن</Link></nav>
      </header>
      <section className="page-intro">
        <Link href="/ontologies" className="back-link">العودة إلى الأنطولوجيات</Link>
        <span className="eyebrow">ONTOLOGY WORKSPACE</span>
        <h1>{ontology.name}</h1>
        <code>{ontology.id}</code>
        {ontology.description && <p>{ontology.description}</p>}
      </section>
      <OntologyWorkspace ontologyId={id} concepts={concepts} relationTypes={relationTypes} graph={graph} />
    </main>
  );
}
