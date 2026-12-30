import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuranService, getTopicService } from "@/src/db/runtime";

type Props = { params: Promise<{ id: string }> };

export default async function TopicPage({ params }: Props) {
  const { id } = await params;
  const topic = (() => {
    try { return getTopicService().get(id); }
    catch { notFound(); }
  })();
  const ayahs = getQuranService().listAyahsForTopic(id);
  const title = topic.names.find((name) => name.preferred)?.value ?? topic.names[0]?.value ?? topic.id;

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-10 text-right">
      <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">الموضوعات</Link>
      <h1 className="mt-5 text-3xl font-bold">{title}</h1>
      {topic.description && <p className="mt-3 leading-8 text-muted-foreground">{topic.description}</p>}
      <section className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">الآيات المرتبطة بالموضوع</h2>
          <span className="text-sm text-muted-foreground">{ayahs.length} آية</span>
        </div>
        {ayahs.length === 0 ? (
          <p className="mt-5 rounded-xl border border-border p-5 text-muted-foreground">
            لا توجد روابط آيات مستوردة لهذا الموضوع بعد.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {ayahs.map(({ ayah, surah }) => (
              <article key={ayah.globalIndex} className="rounded-2xl border border-border p-5">
                <Link href={`/quran/${ayah.surahNumber}/${ayah.ayahNumber}`} className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                  سورة {surah.nameArabic} · الآية {ayah.ayahNumber}
                </Link>
                <p className="mt-3 text-xl leading-[2.2]">{ayah.textUthmani}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
