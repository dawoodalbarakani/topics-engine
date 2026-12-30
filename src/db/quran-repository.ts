import { and, asc, count, desc, eq, like } from "drizzle-orm";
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


    wordFrequency(searchText: string) {
      const rows = db.select({
        surahNumber: sqliteSchema.quranWords.surahNumber,
        occurrences: count(),
      }).from(sqliteSchema.quranWords)
        .where(eq(sqliteSchema.quranWords.searchText, searchText))
        .groupBy(sqliteSchema.quranWords.surahNumber)
        .orderBy(asc(sqliteSchema.quranWords.surahNumber)).all();
      return {
        totalOccurrences: rows.reduce((sum, row) => sum + row.occurrences, 0),
        surahDistribution: rows,
      };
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

    analyzeSequence(tokens: string[], limit: number) {
      const target = tokens.filter(Boolean);
      if (!target.length) return { totalOccurrences: 0, surahDistribution: [], occurrences: [] };

      // Keep the query fully parameterized. Each token is matched against the
      // indexed pattern_text column and every join enforces same-ayah adjacency.
      const joins = target.slice(1).map((_, offset) => {
        const current = offset + 1;
        return `INNER JOIN quran_words w${current}
          ON w${current}.surah_number = w0.surah_number
          AND w${current}.ayah_number = w0.ayah_number
          AND w${current}.word_index = w0.word_index + ${current}
          AND w${current}.pattern_text = ?`;
      }).join("\n");
      const fromAndWhere = `FROM quran_words w0
        ${joins}
        WHERE w0.pattern_text = ?`;
      const params = [...target.slice(1), target[0]];

      const total = db.$client.prepare(`SELECT COUNT(*) AS total ${fromAndWhere}`)
        .get(...params) as { total: number };
      const distribution = db.$client.prepare(`
        SELECT w0.surah_number AS surahNumber, COUNT(*) AS occurrences
        ${fromAndWhere}
        GROUP BY w0.surah_number
        ORDER BY w0.surah_number
      `).all(...params) as Array<{ surahNumber: number; occurrences: number }>;
      const matchedWordColumns = target.map((_, index) =>
        `w${index}.text_uthmani AS matchedWord${index}`,
      ).join(", ");
      const rows = db.$client.prepare(`
        SELECT
          ${matchedWordColumns},
          w0.surah_number AS surahNumber,
          w0.ayah_number AS ayahNumber,
          w0.word_index AS startWordIndex,
          a.global_index AS globalIndex,
          a.text_uthmani AS ayahText,
          s.name_arabic AS surahName
        ${`FROM quran_words w0\n        ${joins}`}
        INNER JOIN quran_ayahs a
          ON a.surah_number = w0.surah_number AND a.ayah_number = w0.ayah_number
        INNER JOIN quran_surahs s ON s.surah_number = w0.surah_number
        WHERE w0.pattern_text = ?
        ORDER BY a.global_index, w0.word_index
        LIMIT ?
      `).all(...params, limit) as Array<{
        surahNumber: number; surahName: string; ayahNumber: number;
        globalIndex: number; startWordIndex: number; ayahText: string;
        [key: string]: unknown;
      }>;

      return {
        totalOccurrences: total.total,
        surahDistribution: distribution,
        occurrences: rows.map((row) => ({
          surahNumber: row.surahNumber,
          surahName: row.surahName,
          ayahNumber: row.ayahNumber,
          globalIndex: row.globalIndex,
          startWordIndex: row.startWordIndex,
          ayahText: row.ayahText,
          matchedWords: target.map((_, index) => String(row[`matchedWord${index}`])),
        })),
      };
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
