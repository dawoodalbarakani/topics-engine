import Link from "next/link";
import { getQuranService } from "@/src/db/runtime";

export default function QuranPatternsPage() {
  const patterns = getQuranService().patterns(3, 100);
  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-10 text-right">
      <Link href="/quran" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">القرآن الكريم</Link>
      <h1 className="mt-5 text-3xl font-bold">النسق اللفظي المتكرر</h1>
      <p className="mt-2 leading-8 text-muted-foreground">
        تراكيب متتابعة من ثلاث كلمات تكررت داخل الآيات. هذا تحليل لترتيب الألفاظ وتكرارها، وليس تفسيراً أو حكماً بلاغياً تلقائياً.
      </p>
      <div className="mt-8 space-y-4">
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
    </main>
  );
}
