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


    getCorpusOverview() {
      return db.$client.prepare(`
        SELECT
          (SELECT COUNT(*) FROM quran_surahs) AS surahCount,
          (SELECT COUNT(*) FROM quran_ayahs) AS ayahCount,
          (SELECT COUNT(*) FROM quran_words) AS wordCount,
          (SELECT COUNT(DISTINCT pattern_text) FROM quran_words) AS distinctWordForms,
          (SELECT COUNT(*) FROM topic_ayahs) AS topicAyahLinks,
          (SELECT COUNT(DISTINCT topic_id) FROM topic_ayahs) AS linkedTopicCount,
          (SELECT COUNT(*) FROM quran_word_ngrams) AS indexedPatterns
      `).get() as {
        surahCount: number; ayahCount: number; wordCount: number;
        distinctWordForms: number; topicAyahLinks: number;
        linkedTopicCount: number; indexedPatterns: number;
      };
    },
    listFrequentWords(limit: number) {
      return db.$client.prepare(`
        SELECT
          pattern_text AS patternText,
          MIN(text_uthmani) AS surfaceForm,
          COUNT(*) AS occurrences,
          COUNT(DISTINCT surah_number) AS surahCount
        FROM quran_words
        GROUP BY pattern_text
        ORDER BY occurrences DESC, pattern_text ASC
        LIMIT ?
      `).all(limit) as Array<{
        patternText: string; surfaceForm: string;
        occurrences: number; surahCount: number;
      }>;
    },
    listSurahProfiles() {
      return db.$client.prepare(`
        SELECT
          s.surah_number AS surahNumber,
          s.name_arabic AS nameArabic,
          s.name_english AS nameEnglish,
          s.revelation_type AS revelationType,
          s.revelation_order AS revelationOrder,
          s.ayah_count AS expectedAyahCount,
          (SELECT COUNT(*) FROM quran_ayahs a
            WHERE a.surah_number = s.surah_number) AS ayahCount,
          (SELECT COUNT(*) FROM quran_words w
            WHERE w.surah_number = s.surah_number) AS wordCount,
          (SELECT a.text_uthmani FROM quran_ayahs a
            WHERE a.surah_number = s.surah_number
            ORDER BY a.global_index ASC LIMIT 1) AS openingAyahText,
          (SELECT a.text_uthmani FROM quran_ayahs a
            WHERE a.surah_number = s.surah_number
            ORDER BY a.global_index DESC LIMIT 1) AS closingAyahText,
          (SELECT w.text_uthmani FROM quran_words w
            INNER JOIN quran_ayahs a
              ON a.surah_number = w.surah_number AND a.ayah_number = w.ayah_number
            WHERE w.surah_number = s.surah_number
            ORDER BY a.global_index ASC, w.word_index ASC LIMIT 1) AS firstWord,
          (SELECT w.text_uthmani FROM quran_words w
            INNER JOIN quran_ayahs a
              ON a.surah_number = w.surah_number AND a.ayah_number = w.ayah_number
            WHERE w.surah_number = s.surah_number
            ORDER BY a.global_index DESC, w.word_index DESC LIMIT 1) AS lastWord
        FROM quran_surahs s
        ORDER BY s.surah_number ASC
      `).all() as Array<{
        surahNumber: number; nameArabic: string; nameEnglish: string;
        revelationType: "Meccan" | "Medinan"; revelationOrder: number;
        expectedAyahCount: number; ayahCount: number; wordCount: number;
        openingAyahText: string | null; closingAyahText: string | null;
        firstWord: string | null; lastWord: string | null;
      }>;
    },
    listSurahLexicalSimilarities(limit: number) {
      return db.$client.prepare(`
        WITH surah_terms AS (
          SELECT DISTINCT surah_number, pattern_text
          FROM quran_words
          WHERE pattern_text <> ''
        ),
        surah_counts AS (
          SELECT surah_number, COUNT(*) AS form_count
          FROM surah_terms
          GROUP BY surah_number
        ),
        shared_terms AS (
          SELECT
            first.surah_number AS first_surah_number,
            second.surah_number AS second_surah_number,
            COUNT(*) AS shared_forms,
            (
              SELECT GROUP_CONCAT(sample.pattern_text, '، ')
              FROM (
                SELECT left_terms.pattern_text
                FROM surah_terms left_terms
                INNER JOIN surah_terms right_terms
                  ON right_terms.pattern_text = left_terms.pattern_text
                WHERE left_terms.surah_number = first.surah_number
                  AND right_terms.surah_number = second.surah_number
                ORDER BY left_terms.pattern_text
                LIMIT 12
              ) sample
            ) AS shared_form_keys
          FROM surah_terms first
          INNER JOIN surah_terms second
            ON second.pattern_text = first.pattern_text
            AND second.surah_number > first.surah_number
          GROUP BY first.surah_number, second.surah_number
          HAVING COUNT(*) >= 2
        )
        SELECT
          shared.first_surah_number AS firstSurahNumber,
          first_surah.name_arabic AS firstSurahName,
          shared.second_surah_number AS secondSurahNumber,
          second_surah.name_arabic AS secondSurahName,
          shared.shared_forms AS sharedForms,
          shared.shared_form_keys AS sharedFormKeys,
          (first_count.form_count + second_count.form_count - shared.shared_forms) AS unionForms,
          CAST(shared.shared_forms AS REAL) /
            (first_count.form_count + second_count.form_count - shared.shared_forms) AS jaccardSimilarity
        FROM shared_terms shared
        INNER JOIN surah_counts first_count
          ON first_count.surah_number = shared.first_surah_number
        INNER JOIN surah_counts second_count
          ON second_count.surah_number = shared.second_surah_number
        INNER JOIN quran_surahs first_surah
          ON first_surah.surah_number = shared.first_surah_number
        INNER JOIN quran_surahs second_surah
          ON second_surah.surah_number = shared.second_surah_number
        ORDER BY jaccardSimilarity DESC, shared.shared_forms DESC,
          shared.first_surah_number ASC, shared.second_surah_number ASC
        LIMIT ?
      `).all(limit) as Array<{
        firstSurahNumber: number; firstSurahName: string;
        secondSurahNumber: number; secondSurahName: string;
        sharedForms: number; sharedFormKeys: string; unionForms: number; jaccardSimilarity: number;
      }>;
    },

    listTopicSurahCoverage(limit: number) {
      return db.$client.prepare(`
        WITH ranked_topics AS (
          SELECT topic_id, COUNT(*) AS total_links
          FROM topic_ayahs
          GROUP BY topic_id
          ORDER BY total_links DESC, topic_id ASC
          LIMIT ?
        )
        SELECT
          t.id AS topicId,
          COALESCE(
            (SELECT n.value FROM topic_names n
              WHERE n.topic_id = t.id AND n.language = 'ar' AND n.preferred = 1 LIMIT 1),
            (SELECT n.value FROM topic_names n
              WHERE n.topic_id = t.id AND n.preferred = 1
              ORDER BY n.language ASC LIMIT 1),
            t.id
          ) AS topicName,
          t.status AS topicStatus,
          s.surah_number AS surahNumber,
          s.name_arabic AS surahName,
          COUNT(*) AS linkedAyahCount,
          CASE WHEN ta.source_reference IS NULL THEN 'curated' ELSE 'imported' END AS source
        FROM ranked_topics ranked
        INNER JOIN topics t ON t.id = ranked.topic_id
        INNER JOIN topic_ayahs ta ON ta.topic_id = t.id
        INNER JOIN quran_surahs s ON s.surah_number = ta.surah_number
        GROUP BY t.id, t.status, s.surah_number, s.name_arabic, source
        ORDER BY ranked.total_links DESC, t.id ASC, s.surah_number ASC, source ASC
      `).all(limit) as Array<{
        topicId: string; topicName: string; topicStatus: string;
        surahNumber: number; surahName: string; linkedAyahCount: number;
        source: "imported" | "curated";
      }>;
    },
    listTopicOverlaps(limit: number) {
      return db.$client.prepare(`
        WITH links AS (
          SELECT topic_id, surah_number, ayah_number,
            CASE WHEN source_reference IS NULL THEN 'curated' ELSE 'imported' END AS source
          FROM topic_ayahs
        ),
        topic_counts AS (
          SELECT topic_id, source, COUNT(*) AS ayah_count
          FROM links
          GROUP BY topic_id, source
        ),
        shared AS (
          SELECT
            first.topic_id AS first_topic_id,
            second.topic_id AS second_topic_id,
            first.source AS source,
            COUNT(*) AS shared_ayah_count
          FROM links first
          INNER JOIN links second
            ON second.surah_number = first.surah_number
            AND second.ayah_number = first.ayah_number
            AND second.source = first.source
            AND second.topic_id > first.topic_id
          GROUP BY first.topic_id, second.topic_id, first.source
        )
        SELECT
          shared.first_topic_id AS firstTopicId,
          COALESCE(
            (SELECT n.value FROM topic_names n WHERE n.topic_id = shared.first_topic_id
              AND n.language = 'ar' AND n.preferred = 1 LIMIT 1),
            (SELECT n.value FROM topic_names n WHERE n.topic_id = shared.first_topic_id
              AND n.preferred = 1 ORDER BY n.language ASC LIMIT 1),
            shared.first_topic_id
          ) AS firstTopicName,
          shared.second_topic_id AS secondTopicId,
          COALESCE(
            (SELECT n.value FROM topic_names n WHERE n.topic_id = shared.second_topic_id
              AND n.language = 'ar' AND n.preferred = 1 LIMIT 1),
            (SELECT n.value FROM topic_names n WHERE n.topic_id = shared.second_topic_id
              AND n.preferred = 1 ORDER BY n.language ASC LIMIT 1),
            shared.second_topic_id
          ) AS secondTopicName,
          shared.source AS source,
          shared.shared_ayah_count AS sharedAyahCount,
          first_count.ayah_count + second_count.ayah_count - shared.shared_ayah_count AS unionAyahCount,
          CAST(shared.shared_ayah_count AS REAL) /
            (first_count.ayah_count + second_count.ayah_count - shared.shared_ayah_count) AS jaccardSimilarity
        FROM shared
        INNER JOIN topic_counts first_count
          ON first_count.topic_id = shared.first_topic_id AND first_count.source = shared.source
        INNER JOIN topic_counts second_count
          ON second_count.topic_id = shared.second_topic_id AND second_count.source = shared.source
        WHERE shared.shared_ayah_count >= 1
        ORDER BY jaccardSimilarity DESC, shared.shared_ayah_count DESC,
          shared.first_topic_id ASC, shared.second_topic_id ASC, shared.source ASC
        LIMIT ?
      `).all(limit) as Array<{
        firstTopicId: string; firstTopicName: string;
        secondTopicId: string; secondTopicName: string;
        source: "imported" | "curated"; sharedAyahCount: number;
        unionAyahCount: number; jaccardSimilarity: number;
      }>;
    },
    listTopicOverlapEvidence(firstTopicId: string, secondTopicId: string, source: "imported" | "curated", limit: number) {
      return db.$client.prepare(`
        SELECT
          a.surah_number AS surahNumber,
          s.name_arabic AS surahName,
          a.ayah_number AS ayahNumber,
          a.text_uthmani AS ayahText,
          first_link.source_reference AS sourceReference
        FROM topic_ayahs first_link
        INNER JOIN topic_ayahs second_link
          ON second_link.surah_number = first_link.surah_number
          AND second_link.ayah_number = first_link.ayah_number
          AND second_link.topic_id = ?
          AND (CASE WHEN second_link.source_reference IS NULL THEN 'curated' ELSE 'imported' END) = ?
        INNER JOIN quran_ayahs a
          ON a.surah_number = first_link.surah_number
          AND a.ayah_number = first_link.ayah_number
        INNER JOIN quran_surahs s ON s.surah_number = a.surah_number
        WHERE first_link.topic_id = ?
          AND (CASE WHEN first_link.source_reference IS NULL THEN 'curated' ELSE 'imported' END) = ?
        ORDER BY a.global_index ASC
        LIMIT ?
      `).all(secondTopicId, source, firstTopicId, source, limit) as Array<{
        surahNumber: number; surahName: string; ayahNumber: number;
        ayahText: string; sourceReference: string | null;
      }>;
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
