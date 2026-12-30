import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSqliteDatabase } from "./client";
import { createSqliteQuranRepository } from "./quran-repository";
import { sqliteSchema } from "./schema/sqlite";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("SQLite Quran repository", () => {
  it("returns full ayah text and ordered word tokens with source provenance", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-quran-"));
    directories.push(directory);
    const db = createSqliteDatabase(join(directory, "topics.db"));
    try {
      db.insert(sqliteSchema.quranSources).values({
        id: "test-source", name: "Test corpus", version: "1",
        license: "test", sourceUrl: "local-test",
        attributionNotice: "test fixture", contentSha256: "test",
        importedAt: new Date().toISOString(),
      }).run();
      db.insert(sqliteSchema.quranSurahs).values({
        surahNumber: 1, nameArabic: "الفاتحة", transliteration: "Al-Fatiha",
        nameEnglish: "The Opening", revelationType: "Meccan",
        revelationOrder: 5, ayahCount: 1,
      }).run();
      db.insert(sqliteSchema.quranAyahs).values({
        globalIndex: 1, surahNumber: 1, ayahNumber: 1,
        textUthmani: "بِسْمِ اللَّهِ", sourceId: "test-source",
      }).run();
      db.insert(sqliteSchema.quranWords).values([
        {
          surahNumber: 1, ayahNumber: 1, wordIndex: 1, textUthmani: "بِسْمِ",
          searchText: "بسم", patternText: "بسم", sourceWordId: 1,
          sourceLocation: "1:1:1", sourceId: "test-source",
        },
        {
          surahNumber: 1, ayahNumber: 1, wordIndex: 2, textUthmani: "اللَّهِ",
          searchText: "الله", patternText: "الله", sourceWordId: 2,
          sourceLocation: "1:1:2", sourceId: "test-source",
        },
      ]).run();

      const result = createSqliteQuranRepository(db).getAyah(1, 1);
      expect(result?.ayah.textUthmani).toBe("بِسْمِ اللَّهِ");
      expect(result?.words.map((word) => word.textUthmani)).toEqual(["بِسْمِ", "اللَّهِ"]);
      expect(result?.source?.id).toBe("test-source");
    } finally {
      db.$client.close();
    }
  });

  it("matches contiguous orthographic patterns without crossing ayah boundaries", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-quran-pattern-"));
    directories.push(directory);
    const db = createSqliteDatabase(join(directory, "topics.db"));
    try {
      db.insert(sqliteSchema.quranSources).values({
        id: "pattern-source", name: "Pattern fixture", version: "1",
        license: "test", sourceUrl: "local-test",
        attributionNotice: "test fixture", contentSha256: "test",
        importedAt: new Date().toISOString(),
      }).run();
      db.insert(sqliteSchema.quranSurahs).values({
        surahNumber: 1, nameArabic: "الفاتحة", transliteration: "Al-Fatiha",
        nameEnglish: "The Opening", revelationType: "Meccan",
        revelationOrder: 5, ayahCount: 2,
      }).run();
      db.insert(sqliteSchema.quranAyahs).values([
        { globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "أَمَّا رَحْمَةٌ", sourceId: "pattern-source" },
        { globalIndex: 2, surahNumber: 1, ayahNumber: 2, textUthmani: "اما رحمه", sourceId: "pattern-source" },
      ]).run();
      db.insert(sqliteSchema.quranWords).values([
        { surahNumber: 1, ayahNumber: 1, wordIndex: 1, textUthmani: "أَمَّا", searchText: "اما", patternText: "أما", sourceWordId: 1, sourceLocation: "1:1:1", sourceId: "pattern-source" },
        { surahNumber: 1, ayahNumber: 1, wordIndex: 2, textUthmani: "رَحْمَةٌ", searchText: "رحمه", patternText: "رحمة", sourceWordId: 2, sourceLocation: "1:1:2", sourceId: "pattern-source" },
        { surahNumber: 1, ayahNumber: 2, wordIndex: 1, textUthmani: "اما", searchText: "اما", patternText: "اما", sourceWordId: 3, sourceLocation: "1:2:1", sourceId: "pattern-source" },
        { surahNumber: 1, ayahNumber: 2, wordIndex: 2, textUthmani: "رحمه", searchText: "رحمه", patternText: "رحمه", sourceWordId: 4, sourceLocation: "1:2:2", sourceId: "pattern-source" },
      ]).run();

      const result = createSqliteQuranRepository(db).analyzeSequence(["أما", "رحمة"], 10);
      expect(result.totalOccurrences).toBe(1);
      expect(result.occurrences[0]).toMatchObject({
        surahNumber: 1, ayahNumber: 1, startWordIndex: 1,
        matchedWords: ["أَمَّا", "رَحْمَةٌ"],
      });
    } finally {
      db.$client.close();
    }
  });


  it("builds corpus overview, ranked word frequencies, and surah opening/closing profiles", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-quran-analytics-"));
    directories.push(directory);
    const db = createSqliteDatabase(join(directory, "topics.db"));
    try {
      db.insert(sqliteSchema.quranSources).values({
        id: "analytics-source", name: "Analytics fixture", version: "1",
        license: "test", sourceUrl: "local-test",
        attributionNotice: "test fixture", contentSha256: "test",
        importedAt: new Date().toISOString(),
      }).run();
      db.insert(sqliteSchema.quranSurahs).values([
        { surahNumber: 1, nameArabic: "الفاتحة", transliteration: "Al-Fatiha", nameEnglish: "The Opening", revelationType: "Meccan", revelationOrder: 5, ayahCount: 2 },
        { surahNumber: 2, nameArabic: "البقرة", transliteration: "Al-Baqara", nameEnglish: "The Cow", revelationType: "Medinan", revelationOrder: 87, ayahCount: 1 },
      ]).run();
      db.insert(sqliteSchema.quranAyahs).values([
        { globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "بِسْمِ اللَّهِ", sourceId: "analytics-source" },
        { globalIndex: 2, surahNumber: 1, ayahNumber: 2, textUthmani: "الرَّحْمَٰنِ الرَّحِيمِ", sourceId: "analytics-source" },
        { globalIndex: 3, surahNumber: 2, ayahNumber: 1, textUthmani: "بِسْمِ الرَّحْمَٰنِ", sourceId: "analytics-source" },
      ]).run();
      db.insert(sqliteSchema.quranWords).values([
        { surahNumber: 1, ayahNumber: 1, wordIndex: 1, textUthmani: "بِسْمِ", searchText: "بسم", patternText: "بسم", sourceWordId: 1, sourceLocation: "1:1:1", sourceId: "analytics-source" },
        { surahNumber: 1, ayahNumber: 1, wordIndex: 2, textUthmani: "اللَّهِ", searchText: "الله", patternText: "الله", sourceWordId: 2, sourceLocation: "1:1:2", sourceId: "analytics-source" },
        { surahNumber: 1, ayahNumber: 2, wordIndex: 1, textUthmani: "الرَّحْمَٰنِ", searchText: "الرحمن", patternText: "الرحمن", sourceWordId: 3, sourceLocation: "1:2:1", sourceId: "analytics-source" },
        { surahNumber: 1, ayahNumber: 2, wordIndex: 2, textUthmani: "الرَّحِيمِ", searchText: "الرحيم", patternText: "الرحيم", sourceWordId: 4, sourceLocation: "1:2:2", sourceId: "analytics-source" },
        { surahNumber: 2, ayahNumber: 1, wordIndex: 1, textUthmani: "بِسْمِ", searchText: "بسم", patternText: "بسم", sourceWordId: 5, sourceLocation: "2:1:1", sourceId: "analytics-source" },
        { surahNumber: 2, ayahNumber: 1, wordIndex: 2, textUthmani: "الرَّحْمَٰنِ", searchText: "الرحمن", patternText: "الرحمن", sourceWordId: 6, sourceLocation: "2:1:2", sourceId: "analytics-source" },
      ]).run();

      const repository = createSqliteQuranRepository(db);
      expect(repository.getCorpusOverview()).toMatchObject({
        surahCount: 2, ayahCount: 3, wordCount: 6, distinctWordForms: 4,
      });
      expect(repository.listFrequentWords(10).find((word) => word.patternText === "بسم")).toMatchObject({
        patternText: "بسم", occurrences: 2, surahCount: 2,
      });
      expect(repository.listSurahProfiles()).toMatchObject([
        {
          surahNumber: 1, ayahCount: 2, wordCount: 4,
          openingAyahText: "بِسْمِ اللَّهِ",
          closingAyahText: "الرَّحْمَٰنِ الرَّحِيمِ",
          firstWord: "بِسْمِ", lastWord: "الرَّحِيمِ",
        },
        {
          surahNumber: 2, ayahCount: 1, wordCount: 2,
          openingAyahText: "بِسْمِ الرَّحْمَٰنِ",
          closingAyahText: "بِسْمِ الرَّحْمَٰنِ",
          firstWord: "بِسْمِ", lastWord: "الرَّحْمَٰنِ",
        },
      ]);
      expect(repository.listSurahLexicalSimilarities(10)).toMatchObject([
        {
          firstSurahNumber: 1, firstSurahName: "الفاتحة",
          secondSurahNumber: 2, secondSurahName: "البقرة",
          sharedForms: 2, sharedFormKeys: expect.stringContaining("بسم"),
          unionForms: 4, jaccardSimilarity: 0.5,
        },
      ]);
    } finally {
      db.$client.close();
    }
  });


  it("reports imported topic coverage by surah and topic overlap with full ayah evidence", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-quran-relationships-"));
    directories.push(directory);
    const db = createSqliteDatabase(join(directory, "topics.db"));
    try {
      db.insert(sqliteSchema.quranSources).values({
        id: "relationship-source", name: "Relationship fixture", version: "1",
        license: "test", sourceUrl: "local-test",
        attributionNotice: "test fixture", contentSha256: "test",
        importedAt: new Date().toISOString(),
      }).run();
      db.insert(sqliteSchema.quranSurahs).values([
        { surahNumber: 1, nameArabic: "الفاتحة", transliteration: "Al-Fatiha", nameEnglish: "The Opening", revelationType: "Meccan", revelationOrder: 5, ayahCount: 2 },
        { surahNumber: 2, nameArabic: "البقرة", transliteration: "Al-Baqara", nameEnglish: "The Cow", revelationType: "Medinan", revelationOrder: 87, ayahCount: 1 },
      ]).run();
      db.insert(sqliteSchema.quranAyahs).values([
        { globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "آية أولى", sourceId: "relationship-source" },
        { globalIndex: 2, surahNumber: 1, ayahNumber: 2, textUthmani: "آية مشتركة", sourceId: "relationship-source" },
        { globalIndex: 3, surahNumber: 2, ayahNumber: 1, textUthmani: "آية ثالثة", sourceId: "relationship-source" },
      ]).run();
      db.insert(sqliteSchema.topics).values([
        { id: "topic-a", status: "active", description: null, createdAt: new Date(0), updatedAt: new Date(0), archivedAt: null },
        { id: "topic-b", status: "active", description: null, createdAt: new Date(0), updatedAt: new Date(0), archivedAt: null },
      ]).run();
      db.insert(sqliteSchema.topicNames).values([
        { id: "name-a", topicId: "topic-a", language: "ar", value: "الموضوع أ", preferred: true, createdAt: new Date(0) },
        { id: "name-b", topicId: "topic-b", language: "ar", value: "الموضوع ب", preferred: true, createdAt: new Date(0) },
      ]).run();
      db.insert(sqliteSchema.topicAyahs).values([
        { topicId: "topic-a", surahNumber: 1, ayahNumber: 1, sourceReference: "legacy:1:1" },
        { topicId: "topic-a", surahNumber: 1, ayahNumber: 2, sourceReference: "legacy:1:2" },
        { topicId: "topic-b", surahNumber: 1, ayahNumber: 2, sourceReference: "legacy:1:2" },
        { topicId: "topic-b", surahNumber: 2, ayahNumber: 1, sourceReference: "legacy:2:1" },
      ]).run();

      const repository = createSqliteQuranRepository(db);
      expect(repository.listTopicSurahCoverage(10)).toMatchObject([
        { topicId: "topic-a", topicName: "الموضوع أ", surahNumber: 1, surahName: "الفاتحة", linkedAyahCount: 2, source: "imported" },
        { topicId: "topic-b", topicName: "الموضوع ب", surahNumber: 1, surahName: "الفاتحة", linkedAyahCount: 1, source: "imported" },
        { topicId: "topic-b", topicName: "الموضوع ب", surahNumber: 2, surahName: "البقرة", linkedAyahCount: 1, source: "imported" },
      ]);
      expect(repository.listTopicOverlaps(10)).toMatchObject([
        {
          firstTopicId: "topic-a", firstTopicName: "الموضوع أ",
          secondTopicId: "topic-b", secondTopicName: "الموضوع ب",
          sharedAyahCount: 1, unionAyahCount: 3, jaccardSimilarity: 1 / 3,
        },
      ]);
      expect(repository.listTopicOverlapEvidence("topic-a", "topic-b", "imported", 5)).toMatchObject([
        { surahNumber: 1, ayahNumber: 2, ayahText: "آية مشتركة", sourceReference: "legacy:1:2" },
      ]);
    } finally {
      db.$client.close();
    }
  });

});
