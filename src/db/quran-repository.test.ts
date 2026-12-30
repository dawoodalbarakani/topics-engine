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
});
