"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Concept = { id: string; ontologyId: string; topicId: string | null; preferredLabel: string; definition: string | null };
type RelationType = {
  id: string; ontologyId: string; code: string; label: string; description: string | null;
  symmetric: boolean; transitive: boolean; allowSelfRelation: boolean; inverseRelationTypeId: string | null;
};
type GraphEdge = {
  id: string; relationTypeId: string; relationTypeCode: string; relationTypeLabel: string;
  subjectConceptId: string; objectConceptId: string; confidence: number | null; provenance: string | null;
  inferred: boolean; inference: "inverse" | "symmetric" | "transitive" | null; evidenceRelationIds: string[];
};
type Props = {
  ontologyId: string;
  concepts: Concept[];
  relationTypes: RelationType[];
  graph: { nodes: Concept[]; edges: GraphEdge[] };
};

export function OntologyWorkspace({ ontologyId, concepts, relationTypes, graph }: Props) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function createResource(event: FormEvent<HTMLFormElement>, endpoint: string, payload: (values: FormData) => object) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload(new FormData(form))),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "تعذر حفظ البيانات");
      form.reset();
      setMessage("تم الحفظ بنجاح. تم تحديث بيانات مساحة العمل.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع");
    } finally {
      setBusy(false);
    }
  }

  const visibleNodes = graph.nodes.slice(0, 30);
  const nodePositions = new Map(visibleNodes.map((node, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(visibleNodes.length, 1) - Math.PI / 2;
    const radius = visibleNodes.length <= 1 ? 0 : visibleNodes.length <= 8 ? 190 : 235;
    return [node.id, { x: 450 + Math.cos(angle) * radius, y: 300 + Math.sin(angle) * radius }];
  }));
  const visibleEdges = graph.edges.filter((edge) => nodePositions.has(edge.subjectConceptId) && nodePositions.has(edge.objectConceptId));

  return (
    <div className="ontology-workspace">
      <section className="panel">
        <div className="panel-heading">
          <div><span className="eyebrow">ADMIN ACCESS</span><h2>صلاحية إدارة الأنطولوجيا</h2></div>
          <span className="status">لا يتم حفظ الرمز</span>
        </div>
        <label className="token-field">رمز API الإداري
          <input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="أدخل TOPICS_API_TOKEN لإجراء التعديلات" />
        </label>
        <p className="muted small">يُرسل الرمز مع طلبات التعديل فقط، ويبقى في ذاكرة هذه الصفحة ولا يُخزّن في قاعدة البيانات أو التخزين المحلي.</p>
        {message && <p className="form-message" role="status">{message}</p>}
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">CONCEPT REGISTRY</span><h2>المفاهيم</h2></div><span className="count">{concepts.length} مفهوم</span></div>
        <div className="concept-grid">
          {concepts.map((concept) => (
            <article className="concept-card" key={concept.id}>
              <strong>{concept.preferredLabel}</strong>
              <code>{concept.id}</code>
              {concept.definition && <p>{concept.definition}</p>}
              {concept.topicId && <span className="muted small">مرتبط بالموضوع: {concept.topicId}</span>}
            </article>
          ))}
          {concepts.length === 0 && <p className="empty-state">لم تُضف مفاهيم بعد. ابدأ بإنشاء المفهوم الأول.</p>}
        </div>
        <form className="form-grid compact-form" onSubmit={(event) => createResource(event, `/api/ontologies/${encodeURIComponent(ontologyId)}/concepts`, (values) => ({
          id: crypto.randomUUID(),
          preferredLabel: String(values.get("label") ?? ""),
          definition: String(values.get("definition") ?? "") || null,
          topicId: String(values.get("topicId") ?? "") || null,
        }))}>
          <label>اسم المفهوم<input name="label" required maxLength={500} placeholder="المفهوم الجديد" /></label>
          <label>معرّف الموضوع المرتبط (اختياري)<input name="topicId" maxLength={200} placeholder="topic-id" /></label>
          <label className="full">التعريف<textarea name="definition" rows={2} maxLength={10000} placeholder="تعريف المفهوم وحدوده" /></label>
          <div className="form-actions"><button className="primary-button" disabled={busy || !token.trim()}>إضافة مفهوم</button></div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">RELATION VOCABULARY</span><h2>أنواع العلاقات</h2></div><span className="count">{relationTypes.length} نوع</span></div>
        <div className="relation-type-list">
          {relationTypes.map((type) => (
            <article className="relation-type-card" key={type.id}>
              <div><strong>{type.label}</strong><code>{type.code}</code></div>
              <div className="tag-row">
                {type.symmetric && <span className="tag">متماثلة</span>}
                {type.transitive && <span className="tag">انتقالية</span>}
                {type.inverseRelationTypeId && <span className="tag">عكس: {type.inverseRelationTypeId}</span>}
                {type.allowSelfRelation && <span className="tag">تسمح بعلاقة ذاتية</span>}
              </div>
              {type.description && <p>{type.description}</p>}
            </article>
          ))}
          {relationTypes.length === 0 && <p className="empty-state">لا توجد أنواع علاقات. عرّف مفردات العلاقات قبل بناء الشبكة.</p>}
        </div>
        <form className="form-grid compact-form" onSubmit={(event) => createResource(event, `/api/ontologies/${encodeURIComponent(ontologyId)}/relation-types`, (values) => ({
          id: crypto.randomUUID(),
          code: String(values.get("code") ?? ""),
          label: String(values.get("label") ?? ""),
          description: String(values.get("description") ?? "") || null,
          symmetric: values.get("symmetric") === "on",
          transitive: values.get("transitive") === "on",
          allowSelfRelation: false,
          inverseRelationTypeId: String(values.get("inverseRelationTypeId") ?? "") || null,
        }))}>
          <label>رمز العلاقة<input name="code" required pattern="[a-z][a-z0-9_:-]*" maxLength={120} placeholder="is_a" /></label>
          <label>التسمية العربية<input name="label" required maxLength={500} placeholder="أعمّ من" /></label>
          <label>العلاقة العكسية (اختياري)
            <select name="inverseRelationTypeId" defaultValue=""><option value="">بدون علاقة عكسية</option>{relationTypes.map((type) => <option value={type.id} key={type.id}>{type.label} · {type.code}</option>)}</select>
          </label>
          <label>الوصف<input name="description" maxLength={5000} placeholder="شرح دلالة العلاقة" /></label>
          <label className="check-label"><input name="symmetric" type="checkbox" /> علاقة متماثلة</label>
          <label className="check-label"><input name="transitive" type="checkbox" /> علاقة انتقالية</label>
          <div className="form-actions"><button className="primary-button" disabled={busy || !token.trim()}>إضافة نوع علاقة</button></div>
        </form>
        <p className="muted small">لإنشاء زوج عكسي، أنشئ النوع الأول دون تحديد عكس، ثم أنشئ النوع الثاني واربطه بالأول، وبعدها حدّث النوع الأول عبر API ليشير إلى الثاني إذا لزم. لا تُضاف العلاقات العكسية إلى قاعدة البيانات تلقائياً.</p>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">KNOWLEDGE GRAPH</span><h2>شبكة المفاهيم والعلاقات</h2></div><span className="count">{graph.nodes.length} عقدة · {graph.edges.length} حافة</span></div>
        <div className="graph-legend"><span><i className="legend-dot direct" /> علاقة مسجلة</span><span><i className="legend-dot inferred" /> علاقة مستنتجة حسابياً</span></div>
        {visibleNodes.length === 0 ? (
          <p className="empty-state">ستظهر الشبكة بعد إضافة المفاهيم والعلاقات.</p>
        ) : (
          <div className="graph-scroll">
            <svg className="ontology-graph" viewBox="0 0 900 620" role="img" aria-label="رسم شبكة مفاهيم الأنطولوجيا">
              <defs><marker id="ontology-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" /></marker></defs>
              {visibleEdges.map((edge) => {
                const from = nodePositions.get(edge.subjectConceptId)!;
                const to = nodePositions.get(edge.objectConceptId)!;
                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2;
                return <g key={edge.id} className={edge.inferred ? "graph-edge inferred-edge" : "graph-edge"}>
                  <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} markerEnd="url(#ontology-arrow)" />
                  <text x={midX} y={midY - 8} textAnchor="middle">{edge.relationTypeLabel}</text>
                </g>;
              })}
              {visibleNodes.map((node) => {
                const point = nodePositions.get(node.id)!;
                return <g key={node.id} className="graph-node">
                  <circle cx={point.x} cy={point.y} r="37" />
                  <text x={point.x} y={point.y + 5} textAnchor="middle">{node.preferredLabel.slice(0, 14)}</text>
                </g>;
              })}
            </svg>
          </div>
        )}
        {graph.nodes.length > visibleNodes.length && <p className="muted small">يعرض الرسم أول 30 مفهوماً لتجنب ازدحام الشبكة. تبقى جميع العلاقات متاحة في قائمة الأدلة أدناه.</p>}
        <div className="edge-list">
          {graph.edges.map((edge) => (
            <article className="edge-row" key={edge.id}>
              <div><strong>{concepts.find((item) => item.id === edge.subjectConceptId)?.preferredLabel ?? edge.subjectConceptId}</strong><span className="edge-arrow"> ← {edge.relationTypeLabel} → </span><strong>{concepts.find((item) => item.id === edge.objectConceptId)?.preferredLabel ?? edge.objectConceptId}</strong></div>
              <span className={edge.inferred ? "tag inferred-tag" : "tag"}>{edge.inferred ? `مستنتجة: ${edge.inference}` : "مسجلة"}</span>
              {edge.inferred && <p className="muted small">الأدلة: {edge.evidenceRelationIds.join("، ")}</p>}
              {!edge.inferred && edge.provenance && <p className="muted small">المصدر: {edge.provenance}</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">ASSERTED RELATIONS</span><h2>إضافة علاقة بين مفهومين</h2></div></div>
        {concepts.length < 2 || relationTypes.length === 0 ? (
          <p className="empty-state">أضف مفهومين على الأقل ونوع علاقة واحداً قبل تسجيل العلاقات.</p>
        ) : (
          <form className="form-grid" onSubmit={(event) => createResource(event, `/api/ontologies/${encodeURIComponent(ontologyId)}/relations`, (values) => ({
            id: crypto.randomUUID(),
            relationTypeId: String(values.get("relationTypeId") ?? ""),
            subjectConceptId: String(values.get("subjectConceptId") ?? ""),
            objectConceptId: String(values.get("objectConceptId") ?? ""),
            confidence: String(values.get("confidence") ?? "") === "" ? null : Number(values.get("confidence")),
            provenance: String(values.get("provenance") ?? "") || null,
          }))}>
            <label>المفهوم المصدر<select name="subjectConceptId" required>{concepts.map((item) => <option key={item.id} value={item.id}>{item.preferredLabel}</option>)}</select></label>
            <label>نوع العلاقة<select name="relationTypeId" required>{relationTypes.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.code}</option>)}</select></label>
            <label>المفهوم الهدف<select name="objectConceptId" required>{concepts.map((item) => <option key={item.id} value={item.id}>{item.preferredLabel}</option>)}</select></label>
            <label>درجة الثقة (0–1)<input name="confidence" type="number" min="0" max="1" step="0.01" placeholder="اختياري" /></label>
            <label className="full">المصدر / مسوّغ العلاقة<input name="provenance" maxLength={5000} placeholder="مرجع، قاعدة، أو ملاحظة توثيقية" /></label>
            <div className="form-actions"><button className="primary-button" disabled={busy || !token.trim()}>تسجيل العلاقة</button></div>
          </form>
        )}
      </section>
    </div>
  );
}
