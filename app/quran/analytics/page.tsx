export const dynamic = "force-dynamic";

import Link from "next/link";
import { getQuranService } from "@/src/db/runtime";

const number = (value: number) => new Intl.NumberFormat("ar").format(value);

export default function QuranAnalyticsPage() {
  const { overview, frequentWords, surahs, lexicalSimilarities, topicSurahCoverage, topicOverlaps } = getQuranService().analytics(30);
  const hasCorpus = overview.ayahCount > 0 && overview.wordCount > 0;

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-6xl px-4 py-10 text-right">
      <Link href="/quran" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">القرآن الكريم</Link>
      <h1 className="mt-5 text-3xl font-bold">التحليل الإحصائي والنسقي</h1>
      <p className="mt-2 max-w-3xl leading-8 text-muted-foreground">
        مؤشرات محسوبة مباشرة من نص الآيات والكلمات المستوردة. التكرار هنا تكرار شكلي وفق مفتاح التطبيع المحافظ، وليس تحليلاً للجذور أو الاشتقاق أو التفسير.
      </p>

      {!hasCorpus ? (
        <section className="mt-8 rounded-2xl border border-border p-6">
          <h2 className="text-lg font-semibold">لم يتم استيراد corpus بعد</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            شغّل مسار استيراد القرآن المعتمد في وثائق المشروع لإظهار مؤشرات السور والآيات والكلمات.
          </p>
          <Link href="/quran" className="mt-4 inline-flex rounded-lg border border-border px-4 py-2 text-sm">العودة إلى فهرس السور</Link>
        </section>
      ) : (
        <>
          <section aria-label="ملخص corpus" className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[
              ["السور", overview.surahCount],
              ["الآيات", overview.ayahCount],
              ["الكلمات", overview.wordCount],
              ["الصيغ اللفظية", overview.distinctWordForms],
              ["روابط الموضوعات بالآيات", overview.topicAyahLinks],
              ["موضوعات مرتبطة", overview.linkedTopicCount],
              ["التراكيب المفهرسة", overview.indexedPatterns],
            ].map(([label, value]) => (
              <article key={label} className="rounded-2xl border border-border p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-2xl font-bold tabular-nums">{number(Number(value))}</p>
              </article>
            ))}
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">أكثر الصيغ اللفظية تكراراً</h2>
            <p className="mt-1 text-sm text-muted-foreground">تجميع حسب pattern_text مع الاحتفاظ بمثال من الرسم العثماني الأصلي.</p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[34rem] text-sm">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-right font-medium">اللفظ</th>
                    <th className="px-4 py-3 text-right font-medium">التكرار</th>
                    <th className="px-4 py-3 text-right font-medium">عدد السور</th>
                  </tr>
                </thead>
                <tbody>
                  {frequentWords.map((word) => (
                    <tr key={word.patternText} className="border-t border-border">
                      <td className="px-4 py-3 text-lg">{word.surfaceForm}</td>
                      <td className="px-4 py-3 tabular-nums">{number(word.occurrences)}</td>
                      <td className="px-4 py-3 tabular-nums">{number(word.surahCount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">التقارب اللفظي بين السور</h2>
            <p className="mt-1 max-w-3xl text-sm leading-7 text-muted-foreground">
              مقارنة مجموعات الصيغ اللفظية المميزة بين كل زوج من السور باستخدام معامل جاكارد: عدد الصيغ المشتركة ÷ عدد الصيغ في اتحاد السورتين. لا تمثل النسبة تشابهاً موضوعياً أو تفسيرياً، ويُعرض فقط الأزواج التي تشترك في صيغتين على الأقل.
            </p>
            {lexicalSimilarities.length === 0 ? (
              <p className="mt-4 rounded-xl border border-border p-4 text-sm text-muted-foreground">لا توجد أزواج تحقق الحد الأدنى من الصيغ المشتركة.</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
                <table className="w-full min-w-[42rem] text-sm">
                  <thead className="bg-muted/60 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-right font-medium">السورتان</th>
                      <th className="px-4 py-3 text-right font-medium">الصيغ المشتركة</th>
                      <th className="px-4 py-3 text-right font-medium">التقارب (Jaccard)</th>
                      <th className="px-4 py-3 text-right font-medium">مفاتيح الصيغ المشتركة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lexicalSimilarities.map((pair) => (
                      <tr key={`${pair.firstSurahNumber}-${pair.secondSurahNumber}`} className="border-t border-border">
                        <td className="px-4 py-3 font-medium">{pair.firstSurahName} · {pair.secondSurahName}</td>
                        <td className="px-4 py-3 tabular-nums">{number(pair.sharedForms)} / {number(pair.unionForms)}</td>
                        <td className="px-4 py-3 tabular-nums">{number(Math.round(pair.jaccardSimilarity * 1000) / 10)}٪</td>
                        <td className="px-4 py-3 leading-7">{pair.sharedFormKeys}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">ملفات السور: الافتتاح والخاتمة</h2>
            <p className="mt-1 text-sm text-muted-foreground">النص الكامل لأول وآخر آية، وأول وآخر كلمة بحسب ترتيب المصحف.</p>
            <div className="mt-4 space-y-3">
              {surahs.map((surah) => (
                <article key={surah.surahNumber} className="rounded-2xl border border-border p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold">{number(surah.surahNumber)}. {surah.nameArabic}</h3>
                    <span className="text-xs text-muted-foreground">
                      {surah.revelationType === "Meccan" ? "مكية" : "مدنية"} · ترتيب النزول المسجل: {number(surah.revelationOrder)}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">افتتاح السورة · أول آية</p>
                      <p className="mt-2 text-lg leading-[2.1]">{surah.openingAyahText ?? "لا توجد بيانات آيات"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">أول كلمة: {surah.firstWord ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">خاتمة السورة · آخر آية</p>
                      <p className="mt-2 text-lg leading-[2.1]">{surah.closingAyahText ?? "لا توجد بيانات آيات"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">آخر كلمة: {surah.lastWord ?? "—"}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>{number(surah.ayahCount)} آية فعلية من {number(surah.expectedAyahCount)} متوقعة · {number(surah.wordCount)} كلمة مفهرسة</span>
                    <Link href={`/quran/${surah.surahNumber}/1`} className="text-emerald-700 hover:underline dark:text-emerald-400">فتح السورة</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
