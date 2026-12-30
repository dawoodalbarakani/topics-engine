import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "./migrate.mjs";
import { buildRepeatedNgrams } from "./import-quran-json.mjs";

export const TANZIL_TEXT_URL = "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true&marks=true&sajdah=true&tatweel=true";
export const TANZIL_METADATA_URL = "https://tanzil.net/res/text/metadata/quran-data.xml";
export const SOURCE_ID = "tanzil-uthmani";

export function normalizeForSearch(value) {
  return value.normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/gu, "")
    .replace(/\u0640/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ة/gu, "ه")
    .trim();
}


function normalizeForPattern(value) {
  return value.normalize("NFC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/gu, "")
    .replace(/\u0640/gu, "")
    .trim();
}

export function parseAyahText(raw, expectedAyahs = 6236) {
  const verses = [];
  const notice = [];
  for (const line of raw.replace(/^\uFEFF/u, "").split(/\r?\n/u)) {
    if (line.startsWith("#")) { notice.push(line); continue; }
    if (!line.trim()) continue;
    const parts = line.split("|");
    if (parts.length < 3) throw new Error(`Invalid Tanzil ayah row: ${line.slice(0, 80)}`);
    const surahNumber = Number(parts.shift());
    const ayahNumber = Number(parts.shift());
    const textUthmani = parts.join("|");
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114 ||
        !Number.isInteger(ayahNumber) || ayahNumber < 1 || !textUthmani.trim()) {
      throw new Error(`Invalid Tanzil ayah identity or text: ${line.slice(0, 80)}`);
    }
    verses.push({ globalIndex: verses.length + 1, surahNumber, ayahNumber, textUthmani });
  }
  if (verses.length !== expectedAyahs) {
    throw new Error(`Expected ${expectedAyahs} ayahs, received ${verses.length}`);
  }
  const keys = new Set();
  for (const verse of verses) {
    const key = `${verse.surahNumber}:${verse.ayahNumber}`;
    if (keys.has(key)) throw new Error(`Duplicate ayah: ${key}`);
    keys.add(key);
  }
  return { verses, attributionNotice: notice.join("\n") };
}

function xmlAttribute(source, name) {
  const match = source.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`, "u"));
  return match?.[1] ?? "";
}

export function parseSurahMetadata(xml, expectedSurahs = 114) {
  const rows = [...xml.matchAll(/<sura\s+([^>]+)\/>/gu)].map((match) => {
    const attrs = match[1];
    const value = {
      surahNumber: Number(xmlAttribute(attrs, "index")),
      ayahCount: Number(xmlAttribute(attrs, "ayas")),
      nameArabic: xmlAttribute(attrs, "name"),
      transliteration: xmlAttribute(attrs, "tname"),
      nameEnglish: xmlAttribute(attrs, "ename"),
      revelationType: xmlAttribute(attrs, "type"),
      revelationOrder: Number(xmlAttribute(attrs, "order")),
    };
    if (!value.surahNumber || !value.ayahCount || !value.nameArabic ||
        !value.transliteration || !value.nameEnglish ||
        !["Meccan", "Medinan"].includes(value.revelationType) ||
        !value.revelationOrder) {
      throw new Error("Invalid Tanzil surah metadata row");
    }
    return value;
  });
  if (rows.length !== expectedSurahs) throw new Error(`Expected ${expectedSurahs} surahs, received ${rows.length}`);
  return rows;
}

export function validateQuranDataset(verses, surahs, { expectedAyahs = 6236, expectedSurahs = 114 } = {}) {
  if (verses.length !== expectedAyahs || surahs.length !== expectedSurahs) {
    throw new Error(`Quran dataset must contain ${expectedSurahs} surahs and ${expectedAyahs} numbered ayahs`);
  }
  const counts = new Map();
  verses.forEach((verse, index) => {
    if (verse.globalIndex !== index + 1) throw new Error("Global ayah order is not continuous");
    counts.set(verse.surahNumber, (counts.get(verse.surahNumber) ?? 0) + 1);
  });
  for (const surah of surahs) {
    if (counts.get(surah.surahNumber) !== surah.ayahCount) {
      throw new Error(`Ayah count mismatch for surah ${surah.surahNumber}`);
    }
  }
  return true;
}

async function download(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Topics-Engine-Quran-Importer/1.0" } });
  if (!response.ok) throw new Error(`Tanzil download failed (${response.status}): ${url}`);
  return response.text();
}

export async function importQuran({
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
  text,
  metadata,
} = {}) {
  const [rawText, rawMetadata] = await Promise.all([
    text ?? download(TANZIL_TEXT_URL),
    metadata ?? download(TANZIL_METADATA_URL),
  ]);
  const parsed = parseAyahText(rawText);
  const surahs = parseSurahMetadata(rawMetadata);
  validateQuranDataset(parsed.verses, surahs);
  const contentSha256 = createHash("sha256").update(rawText, "utf8").digest("hex");
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  runMigrations(databasePath);
  const db = new Database(databasePath);
  db.pragma("foreign_keys = ON");

  const importData = db.transaction(() => {
    db.prepare(`INSERT INTO quran_sources
      (id, name, version, license, source_url, attribution_notice, content_sha256, imported_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        version=excluded.version, attribution_notice=excluded.attribution_notice,
        content_sha256=excluded.content_sha256, imported_at=excluded.imported_at
    `).run(
      SOURCE_ID, "Tanzil Quran Text (Uthmani)", "Tanzil Uthmani",
      "Creative Commons Attribution 3.0", "https://tanzil.net",
      parsed.attributionNotice, contentSha256, new Date().toISOString(),
    );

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
    const insertWord = db.prepare(`INSERT INTO quran_words
      (surah_number, ayah_number, word_index, text_uthmani, search_text, pattern_text, source_word_id, source_location, source_id)
      VALUES (@surahNumber, @ayahNumber, @wordIndex, @textUthmani, @searchText, @patternText, @sourceWordId, @sourceLocation, @sourceId)
    `);
    db.prepare("DELETE FROM quran_word_ngram_occurrences").run();
    db.prepare("DELETE FROM quran_word_ngrams").run();
    db.prepare("DELETE FROM quran_words").run();
    let wordCount = 0;
    let sourceWordId = 0;
    const wordRows = [];
    for (const verse of parsed.verses) {
      insertAyah.run({ ...verse, sourceId: SOURCE_ID });
      const words = verse.textUthmani.match(/\S+/gu) ?? [];
      words.forEach((word, index) => {
        const row = {
          surahNumber: verse.surahNumber, ayahNumber: verse.ayahNumber,
          wordIndex: index + 1, textUthmani: word, searchText: normalizeForSearch(word),
          patternText: normalizeForPattern(word),
          sourceWordId: ++sourceWordId,
          sourceLocation: `${verse.surahNumber}:${verse.ayahNumber}:${index + 1}`,
          sourceId: SOURCE_ID,
        };
        wordRows.push(row);
        insertWord.run(row);
        wordCount += 1;
      });
    }
    const repeatedNgrams = buildRepeatedNgrams(wordRows, 2, 5);
    const insertNgram = db.prepare(`INSERT INTO quran_word_ngrams
      (gram_size, normalized_sequence, surface_sequence, occurrence_count)
      VALUES (@gramSize, @normalizedSequence, @surfaceSequence, @occurrenceCount)
    `);
    const insertOccurrence = db.prepare(`INSERT INTO quran_word_ngram_occurrences
      (ngram_id, surah_number, ayah_number, start_word_index, end_word_index)
      VALUES (@ngramId, @surahNumber, @ayahNumber, @startWordIndex, @endWordIndex)
    `);
    for (const pattern of repeatedNgrams) {
      const inserted = insertNgram.run({
        gramSize: pattern.gramSize, normalizedSequence: pattern.normalizedSequence,
        surfaceSequence: pattern.surfaceSequence, occurrenceCount: pattern.occurrences.length,
      });
      for (const occurrence of pattern.occurrences) {
        insertOccurrence.run({ ngramId: Number(inserted.lastInsertRowid), ...occurrence });
      }
    }
    return {
      ayahCount: parsed.verses.length, surahCount: surahs.length, wordCount,
      repeatedPatterns: repeatedNgrams.length,
      repeatedPatternOccurrences: repeatedNgrams.reduce((sum, pattern) => sum + pattern.occurrences.length, 0),
    };
  });

  try {
    const result = importData();
    return { ...result, contentSha256 };
  } finally {
    db.close();
  }
}

if (process.argv[1] && process.argv[1].endsWith("import-quran.mjs")) {
  importQuran().then((result) => {
    process.stdout.write(
      `Quran import complete: ${result.surahCount} surahs, ${result.ayahCount} ayahs, ${result.wordCount} surface words. SHA-256: ${result.contentSha256}\n`,
    );
  }).catch((error) => {
    process.stderr.write(`Quran import failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
