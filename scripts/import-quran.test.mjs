import { describe, expect, it } from "vitest";
import {
  normalizeForSearch, parseAyahText, parseSurahMetadata, validateQuranDataset,
} from "./import-quran.mjs";

describe("Quran dataset importer", () => {
  it("parses verse rows while retaining the canonical Uthmani text", () => {
    const result = parseAyahText("# Tanzil source notice\n1|1|بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\n1|2|الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", 2);
    expect(result.verses[0].textUthmani).toBe("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ");
    expect(result.attributionNotice).toContain("Tanzil");
  });

  it("rejects malformed and duplicate ayah rows", () => {
    expect(() => parseAyahText("1|1|آية\n1|1|آية ثانية", 2)).toThrow("Duplicate ayah");
    expect(() => parseAyahText("invalid", 1)).toThrow("Invalid Tanzil");
  });

  it("parses official surah metadata", () => {
    const xml = '<quran><suras><sura index="1" ayas="7" name="الفاتحة" tname="Al-Faatiha" ename="The Opening" type="Meccan" order="5" /></suras></quran>';
    expect(parseSurahMetadata(xml, 1)[0]).toMatchObject({
      surahNumber: 1, ayahCount: 7, nameArabic: "الفاتحة", revelationType: "Meccan",
    });
  });

  it("validates verse counts against surah metadata", () => {
    const verses = [
      { globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "آية" },
      { globalIndex: 2, surahNumber: 1, ayahNumber: 2, textUthmani: "آية أخرى" },
    ];
    const surahs = [{
      surahNumber: 1, ayahCount: 2, nameArabic: "الفاتحة",
      transliteration: "Al-Faatiha", nameEnglish: "The Opening",
      revelationType: "Meccan", revelationOrder: 5,
    }];
    expect(validateQuranDataset(verses, surahs, { expectedAyahs: 2, expectedSurahs: 1 })).toBe(true);
    expect(() => validateQuranDataset(verses, [{ ...surahs[0], ayahCount: 7 }], { expectedAyahs: 2, expectedSurahs: 1 })).toThrow("mismatch");
  });

  it("keeps search normalization separate from canonical text", () => {
    expect(normalizeForSearch("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
  });
});
