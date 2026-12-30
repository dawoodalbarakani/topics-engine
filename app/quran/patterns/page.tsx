export const dynamic = "force-dynamic";

import Link from "next/link";
import { getQuranService } from "@/src/db/runtime";

type Props = { searchParams: Promise<{ phrase?: string }> };

export default async function QuranPatternsPage({ searchParams }: Props) {
  const { phrase = "" } = await searchParams;
  let analysis = null;
  let invalidPhrase = false;
  if (phrase.trim()) {
    try { analysis = getQuranService().analyzeSequence(phrase, 100); }
    catch { invalidPhrase = true; }
  }
  const patterns = getQuranService().patterns(3, 100);
  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-10 text-right">
      <Link href="/quran" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">القرآن الكريم</Link>
      <h1 className="mt-5 text-3xl font-bold">النسق اللفظي في القرآن</h1>
      <p className="mt-2 leading-8 text-muted-foreground">
        تحليل ترتيب الكلمات والتراكيب المتكررة داخل الآيات، مع إظهار مواضعها في المصحف. النتائج إحصائية نصية وليست تفسيراً أو حكماً بلاغياً تلقائياً.
      </p>

      <section className="mt-8 rounded-2xl border border-border p-5">
        <h2 className="text-xl font-semibold">تحليل تركيب لفظي</h2>
        <form method="get" action="/quran/patterns" className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="phrase"
            defaultValue={phrase}
            placeholder="أدخل كلمتين إلى ست كلمات متتابعة"
            aria-label="التركيب القرآني"
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-3"
          />
          <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800">
            تحليل النسق
          </button>
        </form>
        {invalidPhrase && <p className="mt-4 text-sm text-red-600">أدخل تركيباً من كلمتين إلى ست كلمات.</p>}
        {analysis && (
          <div className="mt-5">
            <p className="text-sm text-muted-foreground">
              عدد مرات الظهور: <strong className="text-foreground">{analysis.totalOccurrences}</strong>
            </p>
            {analysis.surahDistribution.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {analysis.surahDistribution.map((item) => (
                  <span key={item.surahNumber} className="rounded-lg bg-muted px-3 py-1 text-sm">
                    سورة {item.surahNumber}: {item.occurrences}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 space-y-3">
              {analysis.occurrences.map((item) => (
                <article key={`${item.surahNumber}:${item.ayahNumber}:${item.startWordIndex}`} className="rounded-xl border border-border p-4">
                  <Link href={`/quran/${item.surahNumber}/${item.ayahNumber}`} className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                    سورة {item.surahName} · الآية {item.ayahNumber} · موضع البداية {item.startWordIndex}
                  </Link>
                  <p className="mt-2 text-lg leading-[2.1]">{item.ayahText}</p>
                </article>
              ))}
            </div>
            {analysis.totalOccurrences === 0 && (
              <p className="mt-4 text-muted-foreground">لم يُعثر على هذا التركيب متتابعاً وفق فهرس الكلمات الحالي.</p>
            )}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">أكثر التراكيب الثلاثية تكراراً</h2>
        <div className="mt-4 space-y-4">
          {patterns.map((pattern) => (
            <article key={pattern.id} className="rounded-2xl border border-border p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-2xl leading-[2.1]">{pattern.surfaceSequence}</p>
                <span className="rounded-full bg-muted px-3 py-1 text-sm">{pattern.occurrenceCount} تكرارات</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {pattern.occurrences.map(({ occurrence, surah }) => (
                  <Link
                    key={occurrence.id}
                    href={`/quran/${occurrence.surahNumber}/${occurrence.ayahNumber}`}
                    className="rounded-lg border border-border px-3 py-2 text-sm hover:border-emerald-600"
                  >
                    {surah.nameArabic} · {occurrence.ayahNumber} · كلمة {occurrence.startWordIndex}
                  </Link>
                ))}
              </div>
            </article>
          ))}
          {patterns.length === 0 && (
            <p className="rounded-xl border border-border p-5 text-muted-foreground">
              لم تُنشأ فهارس النسق بعد. أعد استيراد بيانات الآيات والكلمات لتوليدها.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
