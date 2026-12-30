import { and, asc, desc, eq, like } from "drizzle-orm";
import type { createSqliteDatabase } from "./client";
import { sqliteSchema } from "./schema/sqlite";

type SqliteDatabase = ReturnType<typeof createSqliteDatabase>;

export function createSqliteQuranRepository(db: SqliteDatabase) {
  return {
    listSurahs() {
      return db.select().from(sqliteSchema.quranSurahs)
        .orderBy(asc(sqliteSchema.quranSurahs.surahNumber)).all();
    },
    getAyah(surahNumber: number, ayahNumber: number) {
      const ayah = db.select().from(sqliteSchema.quranAyahs)
        .where(and(
          eq(sqliteSchema.quranAyahs.surahNumber, surahNumber),
          eq(sqliteSchema.quranAyahs.ayahNumber, ayahNumber),
        )).get();
      if (!ayah) return null;
      const surah = db.select().from(sqliteSchema.quranSurahs)
        .where(eq(sqliteSchema.quranSurahs.surahNumber, surahNumber)).get() ?? null;
      const source = db.select().from(sqliteSchema.quranSources)
        .where(eq(sqliteSchema.quranSources.id, ayah.sourceId)).get() ?? null;
      const words = db.select().from(sqliteSchema.quranWords)
        .where(and(
          eq(sqliteSchema.quranWords.surahNumber, surahNumber),
          eq(sqliteSchema.quranWords.ayahNumber, ayahNumber),
        )).orderBy(asc(sqliteSchema.quranWords.wordIndex)).all();
      return { ayah, surah, words, source };
    },
    searchWords(searchText: string, limit: number) {
      const matches = db.select({
        word: sqliteSchema.quranWords,
        ayah: sqliteSchema.quranAyahs,
        surah: sqliteSchema.quranSurahs,
      }).from(sqliteSchema.quranWords)
        .innerJoin(sqliteSchema.quranAyahs, and(
          eq(sqliteSchema.quranWords.surahNumber, sqliteSchema.quranAyahs.surahNumber),
          eq(sqliteSchema.quranWords.ayahNumber, sqliteSchema.quranAyahs.ayahNumber),
        ))
        .innerJoin(sqliteSchema.quranSurahs,
          eq(sqliteSchema.quranAyahs.surahNumber, sqliteSchema.quranSurahs.surahNumber))
        .where(like(sqliteSchema.quranWords.searchText, `%${searchText}%`))
        .orderBy(asc(sqliteSchema.quranAyahs.globalIndex), asc(sqliteSchema.quranWords.wordIndex))
        .limit(limit * 5).all();
      type Match = (typeof matches)[number];
      const results = new Map<string, {
        ayah: Match["ayah"];
        surah: Match["surah"];
        matchedWords: string[];
      }>();
      for (const match of matches) {
        const key = `${match.ayah.surahNumber}:${match.ayah.ayahNumber}`;
        const current = results.get(key) ?? {
          ayah: match.ayah, surah: match.surah, matchedWords: [],
        };
        current.matchedWords.push(match.word.textUthmani);
        results.set(key, current);
        if (results.size >= limit) break;
      }
      return [...results.values()];
    },

    listRepeatedNgrams(gramSize: number, limit: number) {
      const patterns = db.select().from(sqliteSchema.quranWordNgrams)
        .where(eq(sqliteSchema.quranWordNgrams.gramSize, gramSize))
        .orderBy(desc(sqliteSchema.quranWordNgrams.occurrenceCount), asc(sqliteSchema.quranWordNgrams.normalizedSequence))
        .limit(limit).all();
      return patterns.map((pattern) => ({
        ...pattern,
        occurrences: db.select({
          occurrence: sqliteSchema.quranWordNgramOccurrences,
          ayah: sqliteSchema.quranAyahs,
          surah: sqliteSchema.quranSurahs,
        }).from(sqliteSchema.quranWordNgramOccurrences)
          .innerJoin(sqliteSchema.quranAyahs, and(
            eq(sqliteSchema.quranWordNgramOccurrences.surahNumber, sqliteSchema.quranAyahs.surahNumber),
            eq(sqliteSchema.quranWordNgramOccurrences.ayahNumber, sqliteSchema.quranAyahs.ayahNumber),
          ))
          .innerJoin(sqliteSchema.quranSurahs,
            eq(sqliteSchema.quranAyahs.surahNumber, sqliteSchema.quranSurahs.surahNumber))
          .where(eq(sqliteSchema.quranWordNgramOccurrences.ngramId, pattern.id))
          .orderBy(asc(sqliteSchema.quranAyahs.globalIndex), asc(sqliteSchema.quranWordNgramOccurrences.startWordIndex))
          .limit(100).all(),
      }));
    },
    listAyahsForTopic(topicId: string) {
      return db.select({
        link: sqliteSchema.topicAyahs,
        ayah: sqliteSchema.quranAyahs,
        surah: sqliteSchema.quranSurahs,
      }).from(sqliteSchema.topicAyahs)
        .innerJoin(sqliteSchema.quranAyahs, and(
          eq(sqliteSchema.topicAyahs.surahNumber, sqliteSchema.quranAyahs.surahNumber),
          eq(sqliteSchema.topicAyahs.ayahNumber, sqliteSchema.quranAyahs.ayahNumber),
        ))
        .innerJoin(sqliteSchema.quranSurahs,
          eq(sqliteSchema.quranAyahs.surahNumber, sqliteSchema.quranSurahs.surahNumber))
        .where(eq(sqliteSchema.topicAyahs.topicId, topicId))
        .orderBy(asc(sqliteSchema.quranAyahs.globalIndex)).all();
    },
  };
}
