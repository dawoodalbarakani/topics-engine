export const dynamic = "force-dynamic";

import Link from "next/link";
import { getQuranService } from "@/src/db/runtime";

export default function QuranIndexPage() {
  const surahs = getQuranService().listSurahs();
  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-10 text-right">
      <h1 className="text-3xl font-bold">القرآن الكريم</h1>
      <p className="mt-2 text-muted-foreground">السور والآيات بالنص العثماني الكامل.</p>
      <Link href="/quran/patterns" className="mt-4 inline-flex rounded-lg border border-border px-4 py-2 text-sm hover:border-emerald-600">استكشاف النسق اللفظي المتكرر</Link>
      <Link href="/quran/analytics" className="mr-2 mt-4 inline-flex rounded-lg border border-border px-4 py-2 text-sm hover:border-emerald-600">التحليل الإحصائي للسور والكلمات</Link>
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {surahs.map((surah) => (
          <Link key={surah.surahNumber} href={`/quran/${surah.surahNumber}/1`} className="rounded-xl border border-border p-4 transition hover:border-emerald-600">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">{surah.surahNumber}. {surah.nameArabic}</span>
              <span className="text-xs text-muted-foreground">{surah.ayahCount} آية</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{surah.nameEnglish} · {surah.revelationType === "Meccan" ? "مكية" : "مدنية"}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
