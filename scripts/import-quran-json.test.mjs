import { describe, expect, it } from "vitest";
import { buildRepeatedNgrams, isAyahNumberMarker, parseVerseRecords, parseWordRecords } from "./import-quran-json.mjs";

const surahs = [{ surahNumber: 1, ayahCount: 2 }];

describe("uploaded Quran JSON import", () => {
  it("validates and preserves full verse text and global Mushaf order", () => {
    const source = {
      "1:1": { id: 1, verse_key: "1:1", surah: 1, ayah: 1, text: "بِسْمِ اللَّهِ" },
      "1:2": { id: 2, verse_key: "1:2", surah: 1, ayah: 2, text: "الْحَمْدُ لِلَّهِ" },
    };
    const result = parseVerseRecords(JSON.stringify(source), surahs, 2);
    expect(result[0].textUthmani).toBe("بِسْمِ اللَّهِ");
    expect(result[1].globalIndex).toBe(2);
  });

  it("distinguishes verse-number markers from actual word tokens", () => {
    expect(isAyahNumberMarker("٢")).toBe(true);
    expect(isAyahNumberMarker("كِتَابٌ")).toBe(false);
    const verses = [
      { globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "بِسْمِ اللَّهِ" },
      { globalIndex: 2, surahNumber: 1, ayahNumber: 2, textUthmani: "الْحَمْدُ لِلَّهِ" },
    ];
    const source = {
      "1:1:1": { id: 1, surah: "1", ayah: "1", word: "1", location: "1:1:1", text: "بِسْمِ" },
      "1:1:2": { id: 2, surah: "1", ayah: "1", word: "2", location: "1:1:2", text: "اللَّهِ" },
      "1:1:3": { id: 3, surah: "1", ayah: "1", word: "3", location: "1:1:3", text: "١" },
      "1:2:1": { id: 4, surah: "1", ayah: "2", word: "1", location: "1:2:1", text: "الْحَمْدُ" },
      "1:2:2": { id: 5, surah: "1", ayah: "2", word: "2", location: "1:2:2", text: "لِلَّهِ" },
      "1:2:3": { id: 6, surah: "1", ayah: "2", word: "3", location: "1:2:3", text: "٢" },
    };
    const result = parseWordRecords(JSON.stringify(source), verses, {
      expectedSourceRecords: 6, expectedMarkers: 2, expectedWords: 4,
    });
    expect(result.words).toHaveLength(4);
    expect(result.markerCount).toBe(2);
    expect(result.words[0].sourceLocation).toBe("1:1:1");
  });

  it("finds repeated contiguous word sequences without crossing ayah boundaries", () => {
    const words = [
      { surahNumber: 1, ayahNumber: 1, wordIndex: 1, textUthmani: "قُلْ", searchText: "قل", patternText: "قل" },
      { surahNumber: 1, ayahNumber: 1, wordIndex: 2, textUthmani: "هُوَ", searchText: "هو", patternText: "هو" },
      { surahNumber: 1, ayahNumber: 2, wordIndex: 1, textUthmani: "قُلْ", searchText: "قل", patternText: "قل" },
      { surahNumber: 1, ayahNumber: 2, wordIndex: 2, textUthmani: "هُوَ", searchText: "هو", patternText: "هو" },
    ];
    const patterns = buildRepeatedNgrams(words, 2, 2);
    expect(patterns).toHaveLength(1);
    expect(patterns[0].normalizedSequence).toBe("قل هو");
    expect(patterns[0].occurrences).toHaveLength(2);
  });

  it("rejects a marker that does not match the ayah number", () => {
    const verses = [{ globalIndex: 1, surahNumber: 1, ayahNumber: 1, textUthmani: "كلمة" }];
    const source = {
      "1:1:1": { id: 1, surah: "1", ayah: "1", word: "1", location: "1:1:1", text: "كلمة" },
      "1:1:2": { id: 2, surah: "1", ayah: "1", word: "2", location: "1:1:2", text: "٢" },
    };
    expect(() => parseWordRecords(JSON.stringify(source), verses, {
      expectedSourceRecords: 2, expectedMarkers: 1, expectedWords: 1,
    })).toThrow("does not match");
  });
});
