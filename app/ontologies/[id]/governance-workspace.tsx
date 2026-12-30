"use client";

import { useState } from "react";

type Evidence = { id: string; kind: string; title: string; uri: string | null; locator: string | null; excerpt: string | null; createdAt: string | Date };
type Relation = { id: string; relationTypeLabel: string; subjectConceptId: string; objectConceptId: string; reviewStatus: string; evidenceTitles: string[] };
type Audit = { id: string; resourceType: string; resourceId: string; action: string; actor: string; createdAt: string | Date };

const statusLabels: Record<string, string> = {
  proposed: "بانتظار المراجعة", approved: "معتمد", rejected: "مرفوض", deprecated: "متقادم",
};
const kindLabels: Record<string, string> = {
  document: "وثيقة", url: "رابط", quran_ayah: "آية قرآنية", citation: "مرجع علمي",
  manual_note: "ملاحظة", import: "استيراد",
};

export function GovernanceWorkspace({ ontologyId, initialEvidence, relations, initialAudit }:
  { ontologyId: string; initialEvidence: Evidence[]; relations: Relation[]; initialAudit: Audit[] }) {
  const [token, setToken] = useState("");
  const [evidence, setEvidence] = useState(initialEvidence);
  const [audit, setAudit] = useState(initialAudit);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("manual_note");
  const [title, setTitle] = useState("");
  const [uri, setUri] = useState("");
  const [locator, setLocator] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [relationId, setRelationId] = useState(relations[0]?.id ?? "");
  const [evidenceId, setEvidenceId] = useState(initialEvidence[0]?.id ?? "");

  async function mutate(url: string, method: string, body: unknown) {
    const response = await fetch(url, {
      method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message ?? "تعذر تنفيذ العملية");
    return result.data;
  }

  async function createEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    try {
      const created = await mutate(`/api/ontologies/${ontologyId}/evidence`, "POST", { kind, title, uri: uri || null, locator: locator || null, excerpt: excerpt || null });
      setEvidence((current) => [created, ...current]); setTitle(""); setUri(""); setLocator(""); setExcerpt("");
      setEvidenceId(created.id); setMessage("تم حفظ مصدر الدليل وتسجيل العملية في سجل التدقيق.");
      const refreshed = await fetch(`/api/ontologies/${ontologyId}/audit`).then((r) => r.json());
      if (refreshed.data) setAudit(refreshed.data);
    } catch (error) { setMessage(error instanceof Error ? error.message : "حدث خطأ"); }
  }

  async function attachEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    try {
      await mutate(`/api/ontologies/${ontologyId}/relations/${relationId}/evidence`, "POST", { evidenceId });
      setMessage("تم ربط الدليل بالعلاقة.");
      const refreshed = await fetch(`/api/ontologies/${ontologyId}/audit`).then((r) => r.json());
      if (refreshed.data) setAudit(refreshed.data);
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "حدث خطأ"); }
  }

  async function review(relation: Relation, status: string) {
    setMessage("");
    try {
      await mutate(`/api/ontologies/${ontologyId}/relations/${relation.id}/review`, "PATCH", { status });
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "حدث خطأ"); }
  }

  return (
    <main className="governance-page">
      <header className="page-intro">
        <a className="back-link" href={`/ontologies/${ontologyId}`}>العودة إلى مساحة الأنطولوجيا</a>
        <span className="eyebrow">KNOWLEDGE GOVERNANCE</span>
        <h1>حوكمة المعرفة والأدلة</h1>
        <p>إدارة مصادر الاستدلال، مراجعة العلاقات الدلالية، وتتبع التغييرات.</p>
      </header>

      <section className="governance-token panel">
        <div><strong>مفتاح صلاحية التعديل</strong><small>يُستخدم في الطلبات الحالية فقط ولا يُحفظ في التخزين المحلي.</small></div>
        <input type="password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="TOPICS_API_TOKEN" autoComplete="off" />
      </section>
      {message && <p className="governance-message" role="status">{message}</p>}

      <section className="governance-grid">
        <form className="panel governance-form" onSubmit={createEvidence}>
          <div className="section-title-row"><div><span className="eyebrow">EVIDENCE REGISTRY</span><h2>إضافة مصدر دليل</h2></div><span className="governance-count">{evidence.length}</span></div>
          <label>نوع المصدر<select value={kind} onChange={(event) => setKind(event.target.value)}>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>عنوان المصدر<input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={500} /></label>
          <label>الرابط (اختياري)<input type="url" value={uri} onChange={(event) => setUri(event.target.value)} placeholder="https://" /></label>
          <label>الموضع / المعرّف<input value={locator} onChange={(event) => setLocator(event.target.value)} placeholder="مثال: البقرة: 255" /></label>
          <label>مقتطف أو نص داعم<textarea value={excerpt} onChange={(event) => setExcerpt(event.target.value)} rows={3} /></label>
          <button type="submit" disabled={!token.trim()}>حفظ مصدر الدليل</button>
        </form>

        <form className="panel governance-form" onSubmit={attachEvidence}>
          <div className="section-title-row"><div><span className="eyebrow">RELATION EVIDENCE</span><h2>ربط دليل بعلاقة</h2></div></div>
          <label>العلاقة<select required value={relationId} onChange={(event) => setRelationId(event.target.value)}>{relations.map((item) => <option key={item.id} value={item.id}>{item.subjectConceptId} — {item.relationTypeLabel} — {item.objectConceptId}</option>)}</select></label>
          <label>مصدر الدليل<select required value={evidenceId} onChange={(event) => setEvidenceId(event.target.value)}>{evidence.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <p className="governance-help">يمكن إسناد عدة مصادر إلى العلاقة الواحدة. يُسجل كل ربط في سجل التدقيق.</p>
          <button type="submit" disabled={!token.trim() || !relationId || !evidenceId}>ربط المصدر بالعلاقة</button>
          <div className="evidence-list">{evidence.slice(0, 5).map((item) => <article key={item.id}><span>{kindLabels[item.kind] ?? item.kind}</span><strong>{item.title}</strong><small>{item.locator || item.uri || item.id}</small></article>)}</div>
        </form>
      </section>

      <section className="panel governance-review">
        <div className="section-title-row"><div><span className="eyebrow">REVIEW QUEUE</span><h2>مراجعة العلاقات الدلالية</h2></div><span className="governance-count">{relations.filter((item) => item.reviewStatus === "proposed").length} قيد المراجعة</span></div>
        {relations.length === 0 ? <p className="governance-empty">لا توجد علاقات مسجلة بعد.</p> : <div className="governance-table-wrap"><table className="governance-table"><thead><tr><th>العلاقة</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>
          {relations.map((item) => <tr key={item.id}><td><strong>{item.subjectConceptId} → {item.objectConceptId}</strong><small>{item.relationTypeLabel} · {item.id}</small><small>الأدلة: {item.evidenceTitles.length ? item.evidenceTitles.join("، ") : "لا توجد أدلة مرتبطة"}</small></td><td><span className={`review-pill ${item.reviewStatus}`}>{statusLabels[item.reviewStatus] ?? item.reviewStatus}</span></td><td><div className="review-actions"><button disabled={!token.trim() || item.reviewStatus === "approved"} onClick={() => review(item, "approved")}>اعتماد</button><button className="secondary" disabled={!token.trim() || item.reviewStatus === "rejected"} onClick={() => review(item, "rejected")}>رفض</button><button className="secondary" disabled={!token.trim() || item.reviewStatus === "deprecated"} onClick={() => review(item, "deprecated")}>تقادم</button></div></td></tr>)}
        </tbody></table></div>}
      </section>

      <section className="panel governance-review">
        <div className="section-title-row"><div><span className="eyebrow">IMMUTABLE AUDIT TRAIL</span><h2>سجل التدقيق</h2></div><span className="governance-count">{audit.length} حدث</span></div>
        {audit.length === 0 ? <p className="governance-empty">لا توجد أحداث تدقيق حتى الآن.</p> : <div className="audit-list">{audit.map((item) => <article key={item.id}><span>{item.action}</span><strong>{item.resourceType} · {item.resourceId}</strong><small>{item.actor} · {new Date(item.createdAt).toLocaleString("ar")}</small></article>)}</div>}
      </section>
    </main>
  );
}
