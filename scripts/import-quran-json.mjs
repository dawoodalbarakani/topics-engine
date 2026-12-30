import { createHash } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "./migrate.mjs";

const SURAH_METADATA_PATH = resolve("data/quran/surahs.json");
const VERSE_SOURCE_ID = "user-uthmani-ayah-json";
const WORD_SOURCE_ID = "user-uthmani-word-json";
const METADATA_SOURCE_ID = "tanzil-surah-metadata";

function normalizeSearch(value) {
  return value.normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/gu, "")
    .replace(/\u0640/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ة/gu, "ه")
    .trim();
}

function normalizePattern(value) {
  return value.normalize("NFC")
    .replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]/gu, "")
    .replace(/\\u0640/gu, "")
    .trim();
}

function arabicDigitsToNumber(value) {
  const digits = "٠١٢٣٤٥٦٧٨٩";
  return Number([...value].map((char) => digits.indexOf(char)).join(""));
}

export function isAyahNumberMarker(value) {
  return /^[٠-٩]+$/u.test(value);
}

export function parseVerseRecords(raw, surahMetadata, expectedAyahs = 6236) {
  const source = JSON.parse(raw);
  const entries = Object.entries(source).map(([key, value]) => ({ key, ...value }))
    .sort((a, b) => a.id - b.id);
  if (entries.length !== expectedAyahs) {
    throw new Error(`Expected ${expectedAyahs} ayah records, received ${entries.length}`);
  }
  const metadataByNumber = new Map(surahMetadata.map((surah) => [surah.surahNumber, surah]));
  const verses = entries.map((entry, index) => {
    const key = `${entry.surah}:${entry.ayah}`;
    if (entry.key !== key || entry.verse_key !== key || entry.id !== index + 1 ||
        !metadataByNumber.has(entry.surah) || !entry.text?.trim()) {
      throw new Error(`Invalid ayah JSON record at ${entry.key}`);
    }
    return {
      globalIndex: entry.id,
      surahNumber: entry.surah,
      ayahNumber: entry.ayah,
      textUthmani: entry.text,
    };
  });
  const counts = new Map();
  let previousSurah = 0;
  for (const verse of verses) {
    if (verse.surahNumber < previousSurah) throw new Error("Ayah JSON is not in Mushaf order");
    previousSurah = verse.surahNumber;
    const expectedAyah = (counts.get(verse.surahNumber) ?? 0) + 1;
    if (verse.ayahNumber !== expectedAyah) throw new Error(`Ayah sequence gap at ${verse.surahNumber}:${verse.ayahNumber}`);
    counts.set(verse.surahNumber, expectedAyah);
  }
  if (surahMetadata.length !== 114) throw new Error("Surah metadata must contain 114 surahs");
  for (let index = 0; index < surahMetadata.length; index += 1) {
    if (surahMetadata[index].surahNumber !== index + 1) throw new Error("Surah metadata order is not canonical");
  }
  for (const surah of surahMetadata) {
    if (counts.get(surah.surahNumber) !== surah.ayahCount) {
      throw new Error(`Ayah count mismatch for surah ${surah.surahNumber}`);
    }
  }
  return verses;
}

export function parseWordRecords(raw, verses, {
  expectedSourceRecords = 83668,
  expectedMarkers = 6236,
  expectedWords = 77432,
} = {}) {
  const source = JSON.parse(raw);
  const entries = Object.entries(source).map(([key, value]) => ({ key, ...value }))
    .sort((a, b) => a.id - b.id);
  if (entries.length !== expectedSourceRecords) {
    throw new Error(`Expected ${expectedSourceRecords} source word records, received ${entries.length}`);
  }
  const verseKeys = new Set(verses.map((verse) => `${verse.surahNumber}:${verse.ayahNumber}`));
  const grouped = new Map();
  const sourceIds = new Set();
  for (const entry of entries) {
    const surahNumber = Number(entry.surah);
    const ayahNumber = Number(entry.ayah);
    const wordIndex = Number(entry.word);
    const location = `${surahNumber}:${ayahNumber}:${wordIndex}`;
    if (entry.key !== location || entry.location !== location ||
        !Number.isInteger(entry.id) || sourceIds.has(entry.id) ||
        !Number.isInteger(wordIndex) || wordIndex < 1 ||
        !verseKeys.has(`${surahNumber}:${ayahNumber}`) || !entry.text?.trim()) {
      throw new Error(`Invalid word JSON record at ${entry.key}`);
    }
    sourceIds.add(entry.id);
    const key = `${surahNumber}:${ayahNumber}`;
    const list = grouped.get(key) ?? [];
    list.push({ sourceWordId: entry.id, sourceLocation: location, wordIndex, textUthmani: entry.text });
    grouped.set(key, list);
  }

  const words = [];
  let markerCount = 0;
  for (const verse of verses) {
    const key = `${verse.surahNumber}:${verse.ayahNumber}`;
    const list = (grouped.get(key) ?? []).sort((a, b) => a.wordIndex - b.wordIndex);
    for (let index = 0; index < list.length; index += 1) {
      if (list[index].wordIndex !== index + 1) throw new Error(`Word position gap in ${key}`);
    }
    const markers = list.filter((word) => isAyahNumberMarker(word.textUthmani));
    if (markers.length !== 1 || list.at(-1)?.sourceWordId !== markers[0]?.sourceWordId) {
      throw new Error(`Expected one terminal ayah-number marker for ${key}`);
    }
    if (arabicDigitsToNumber(markers[0].textUthmani) !== verse.ayahNumber) {
      throw new Error(`Ayah marker does not match reference ${key}`);
    }
    markerCount += 1;
    for (const word of list.slice(0, -1)) {
      words.push({
        surahNumber: verse.surahNumber,
        ayahNumber: verse.ayahNumber,
        wordIndex: word.wordIndex,
        textUthmani: word.textUthmani,
        searchText: normalizeSearch(word.textUthmani),
        patternText: normalizePattern(word.textUthmani),
        sourceWordId: word.sourceWordId,
        sourceLocation: word.sourceLocation,
      });
    }
  }
  if (markerCount !== expectedMarkers) throw new Error(`Expected ${expectedMarkers} ayah markers, received ${markerCount}`);
  if (words.length !== expectedWords) throw new Error(`Expected ${expectedWords} word tokens, received ${words.length}`);
  return { words, markerCount, sourceRecordCount: entries.length };
}


export function buildRepeatedNgrams(words, minSize = 2, maxSize = 5) {
  const byAyah = new Map();
  for (const word of words) {
    const key = `${word.surahNumber}:${word.ayahNumber}`;
    const list = byAyah.get(key) ?? [];
    list.push(word);
    byAyah.set(key, list);
  }
  const groups = new Map();
  for (const list of byAyah.values()) {
    list.sort((a, b) => a.wordIndex - b.wordIndex);
    for (let start = 0; start < list.length; start += 1) {
      for (let size = minSize; size <= maxSize && start + size <= list.length; size += 1) {
        const slice = list.slice(start, start + size);
        if (slice.some((word, index) => index > 0 && word.wordIndex !== slice[index - 1].wordIndex + 1)) continue;
        const normalizedSequence = slice.map((word) => word.patternText).join(" ");
        const key = `${size}:${normalizedSequence}`;
        const group = groups.get(key) ?? {
          gramSize: size,
          normalizedSequence,
          surfaceSequence: slice.map((word) => word.textUthmani).join(" "),
          occurrences: [],
        };
        group.occurrences.push({
          surahNumber: slice[0].surahNumber,
          ayahNumber: slice[0].ayahNumber,
          startWordIndex: slice[0].wordIndex,
          endWordIndex: slice.at(-1).wordIndex,
        });
        groups.set(key, group);
      }
    }
  }
  return [...groups.values()].filter((group) => group.occurrences.length > 1);
}

function sourceRecord(db, { id, name, version, license, sourceUrl, notice, sha256, importedAt }) {
  db.prepare(`INSERT INTO quran_sources
    (id, name, version, license, source_url, attribution_notice, content_sha256, imported_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      version=excluded.version, license=excluded.license, source_url=excluded.source_url,
      attribution_notice=excluded.attribution_notice, content_sha256=excluded.content_sha256,
      imported_at=excluded.imported_at
  `).run(id, name, version, license, sourceUrl, notice, sha256, importedAt);
}

export function importQuranJson({
  versePath,
  wordPath,
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
} = {}) {
  if (!versePath || !wordPath) {
    throw new Error("Provide both verse JSON and word JSON file paths");
  }
  const rawVerses = readFileSync(resolve(versePath), "utf8");
  const rawWords = readFileSync(resolve(wordPath), "utf8");
  const rawSurahs = readFileSync(SURAH_METADATA_PATH, "utf8");
  const surahs = JSON.parse(rawSurahs);
  const verses = parseVerseRecords(rawVerses, surahs);
  const parsedWords = parseWordRecords(rawWords, verses);
  const repeatedNgrams = buildRepeatedNgrams(parsedWords.words);
  const now = new Date().toISOString();
  const hashes = {
    verses: createHash("sha256").update(rawVerses).digest("hex"),
    words: createHash("sha256").update(rawWords).digest("hex"),
    surahs: createHash("sha256").update(rawSurahs).digest("hex"),
  };

  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  runMigrations(databasePath);
  const db = new Database(databasePath);
  db.pragma("foreign_keys = ON");
  try {
    const importData = db.transaction(() => {
      sourceRecord(db, {
        id: VERSE_SOURCE_ID, name: "User-provided Uthmani ayah JSON",
        version: "uploaded snapshot", license: "Not stated in uploaded file",
        sourceUrl: "user-provided: uthmani.json",
        notice: "The uploaded JSON contains no embedded license or upstream attribution. Preserve this provenance and verify redistribution rights before publishing the text.",
        sha256: hashes.verses, importedAt: now,
      });
      sourceRecord(db, {
        id: WORD_SOURCE_ID, name: "User-provided Quran word JSON",
        version: "uploaded snapshot", license: "Not stated in uploaded file",
        sourceUrl: "user-provided: uthmani(1).json",
        notice: "The uploaded JSON contains no embedded license or upstream attribution. Preserve original token text and source IDs; verify redistribution rights before publishing.",
        sha256: hashes.words, importedAt: now,
      });
      sourceRecord(db, {
        id: METADATA_SOURCE_ID, name: "Tanzil Quran surah metadata",
        version: "quran-data.xml snapshot", license: "Creative Commons Attribution 3.0",
        sourceUrl: "https://tanzil.net/res/text/metadata/quran-data.xml",
        notice: "Surah metadata source: Tanzil.net. Attribution and source link: https://tanzil.net.",
        sha256: hashes.surahs, importedAt: now,
      });

      const insertSurah = db.prepare(`INSERT INTO quran_surahs
        (surah_number, name_arabic, transliteration, name_english, revelation_type, revelation_order, ayah_count)
        VALUES (@surahNumber, @nameArabic, @transliteration, @nameEnglish, @revelationType, @revelationOrder, @ayahCount)
        ON CONFLICT(surah_number) DO UPDATE SET
          name_arabic=excluded.name_arabic, transliteration=excluded.transliteration,
          name_english=excluded.name_english, revelation_type=excluded.revelation_type,
          revelation_order=excluded.revelation_order, ayah_count=excluded.ayah_count
      `);
      surahs.forEach((surah) => insertSurah.run(surah));

      const insertAyah = db.prepare(`INSERT INTO quran_ayahs
        (global_index, surah_number, ayah_number, text_uthmani, source_id)
        VALUES (@globalIndex, @surahNumber, @ayahNumber, @textUthmani, @sourceId)
        ON CONFLICT(surah_number, ayah_number) DO UPDATE SET
          global_index=excluded.global_index, text_uthmani=excluded.text_uthmani,
          source_id=excluded.source_id
      `);
      verses.forEach((verse) => insertAyah.run({ ...verse, sourceId: VERSE_SOURCE_ID }));

      db.prepare("DELETE FROM quran_words").run();
      db.prepare("DELETE FROM quran_word_ngram_occurrences").run();
      db.prepare("DELETE FROM quran_word_ngrams").run();
      const insertWord = db.prepare(`INSERT INTO quran_words
        (surah_number, ayah_number, word_index, text_uthmani, search_text, pattern_text, source_word_id, source_location, source_id)
        VALUES (@surahNumber, @ayahNumber, @wordIndex, @textUthmani, @searchText, @patternText, @sourceWordId, @sourceLocation, @sourceId)
      `);
      for (const word of parsedWords.words) insertWord.run({ ...word, sourceId: WORD_SOURCE_ID });

      const insertNgram = db.prepare(`INSERT INTO quran_word_ngrams
        (gram_size, normalized_sequence, surface_sequence, occurrence_count)
        VALUES (@gramSize, @normalizedSequence, @surfaceSequence, @occurrenceCount)
      `);
      const insertOccurrence = db.prepare(`INSERT INTO quran_word_ngram_occurrences
        (ngram_id, surah_number, ayah_number, start_word_index, end_word_index)
        VALUES (@ngramId, @surahNumber, @ayahNumber, @startWordIndex, @endWordIndex)
      `);
      for (const pattern of repeatedNgrams) {
        const result = insertNgram.run({
          gramSize: pattern.gramSize,
          normalizedSequence: pattern.normalizedSequence,
          surfaceSequence: pattern.surfaceSequence,
          occurrenceCount: pattern.occurrences.length,
        });
        for (const occurrence of pattern.occurrences) {
          insertOccurrence.run({ ngramId: Number(result.lastInsertRowid), ...occurrence });
        }
      }
    });
    importData();
    return {
      surahs: surahs.length,
      ayahs: verses.length,
      sourceWordRecords: parsedWords.sourceRecordCount,
      ayahNumberMarkersExcluded: parsedWords.markerCount,
      wordTokens: parsedWords.words.length,
      repeatedPatterns: repeatedNgrams.length,
      repeatedPatternOccurrences: repeatedNgrams.reduce((sum, pattern) => sum + pattern.occurrences.length, 0),
      hashes,
    };
  } finally {
    db.close();
  }
}

if (process.argv[1] && process.argv[1].endsWith("import-quran-json.mjs")) {
  try {
    const result = importQuranJson({ versePath: process.argv[2], wordPath: process.argv[3] });
    process.stdout.write(`Quran JSON import complete: ${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`Quran JSON import failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
