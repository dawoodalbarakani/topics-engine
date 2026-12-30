import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuranService } from "@/src/db/runtime";

type Props = { params: Promise<{ surah: string; ayah: string }> };

export default async function QuranAyahPage({ params }: Props) {
  const { surah, ayah } = await params;
  const surahNumber = Number(surah);
  const ayahNumber = Number(ayah);
  if (!Number.isInteger(surahNumber) || !Number.isInteger(ayahNumber)) notFound();

  const result = (() => {
    try { return getQuranService().getAyah(surahNumber, ayahNumber); }
    catch { notFound(); }
  })();

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-4xl px-4 py-10 text-right">
      <Link href="/quran" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
        القرآن الكريم
      </Link>
      <header className="mt-6 border-b border-border pb-5">
        <p className="text-sm text-muted-foreground">
          {result.surah?.revelationType === "Meccan" ? "مكية" : "مدنية"} · السورة {surahNumber}
        </p>
        <h1 className="mt-2 text-3xl font-bold">{result.surah?.nameArabic ?? `سورة ${surahNumber}`}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          الآية {ayahNumber} · الترتيب في المصحف {result.ayah.globalIndex}
        </p>
      </header>
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 sm:p-10">
        <p className="text-center text-2xl leading-[2.4] sm:text-4xl sm:leading-[2.5]">
          {result.ayah.textUthmani}
          <span className="mx-2 inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-amber-500/60 px-2 align-middle text-sm text-amber-700 dark:text-amber-300">
            {ayahNumber}
          </span>
        </p>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">كلمات الآية وترتيبها</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          الكلمات مرتبة بحسب ملف الكلمات المرفق. وقد تختلف بعض علامات الرسم عن نص الآية؛ لذلك لا نعيد بناء نص الآية من الكلمات.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {result.words.map((word) => (
            <span key={word.id} className="rounded-xl border border-border px-3 py-2">
              <span className="text-xs text-muted-foreground">{word.wordIndex}</span>
              <span className="mr-2 text-lg">{word.textUthmani}</span>
            </span>
          ))}
        </div>
      </section>
      <footer className="mt-10 border-t border-border pt-4 text-xs leading-6 text-muted-foreground">
        المصدر: {result.source?.name ?? "غير محدد"} · {result.source?.license ?? "الترخيص غير محدد"} · {result.source?.sourceUrl ?? ""}
      </footer>
    </main>
  );
}
