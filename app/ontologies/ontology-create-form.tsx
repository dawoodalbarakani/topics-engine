"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function OntologyCreateForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/ontologies", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: String(values.get("id") ?? ""),
          name: String(values.get("name") ?? ""),
          description: String(values.get("description") ?? "") || null,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "تعذر إنشاء الأنطولوجيا");
      form.reset();
      setMessage("تم إنشاء الأنطولوجيا.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div><span className="eyebrow">NEW ONTOLOGY</span><h2>إنشاء أنطولوجيا</h2></div>
        <span className="status">إدارة محمية برمز API</span>
      </div>
      <form className="form-grid" onSubmit={submit}>
        <label>رمز API الإداري
          <input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} required placeholder="TOPICS_API_TOKEN" />
        </label>
        <label>المعرّف الثابت
          <input name="id" required maxLength={200} placeholder="مثال: quran-concepts" />
        </label>
        <label>اسم الأنطولوجيا
          <input name="name" required maxLength={500} placeholder="مثال: أنطولوجيا المفاهيم" />
        </label>
        <label className="full">الوصف
          <textarea name="description" rows={3} maxLength={5000} placeholder="الغرض والنطاق وحدود الأنطولوجيا" />
        </label>
        <div className="form-actions"><button className="primary-button" disabled={busy || !token.trim()}>{busy ? "جارٍ الإنشاء…" : "إنشاء الأنطولوجيا"}</button></div>
      </form>
      {message && <p className="form-message" role="status">{message}</p>}
    </section>
  );
}
