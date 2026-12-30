import Database from "better-sqlite3";

const databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db";
const db = new Database(databasePath, { readonly: true, fileMustExist: true });
db.pragma("foreign_keys = ON");

try {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
  const result = {
    surahs: count("quran_surahs"),
    ayahs: count("quran_ayahs"),
    words: count("quran_words"),
    repeatedPatterns: count("quran_word_ngrams"),
    patternOccurrences: count("quran_word_ngram_occurrences"),
    topicAyahLinks: count("topic_ayahs"),
    foreignKeyViolations: db.pragma("foreign_key_check").length,
    ayahCountMismatches: db.prepare(`
      SELECT COUNT(*) AS count FROM quran_surahs s
      WHERE s.ayah_count <> (
        SELECT COUNT(*) FROM quran_ayahs a WHERE a.surah_number = s.surah_number
      )
    `).get().count,
    missingPatternKeys: db.prepare("SELECT COUNT(*) AS count FROM quran_words WHERE pattern_text = \"\"").get().count,
    markerTokensStoredAsWords: db.prepare(
      "SELECT COUNT(*) AS count FROM quran_words WHERE search_text GLOB '[٠-٩]*' AND search_text NOT GLOB '*[^٠-٩]*'",
    ).get().count,
    patternOccurrenceMismatches: db.prepare(`
      SELECT COUNT(*) AS count FROM quran_word_ngrams n
      WHERE n.occurrence_count <> (
        SELECT COUNT(*) FROM quran_word_ngram_occurrences o WHERE o.ngram_id = n.id
      )
    `).get().count,
  };

  const passed = result.surahs === 114 && result.ayahs === 6236 &&
    result.words === 77432 && result.missingPatternKeys === 0 && result.foreignKeyViolations === 0 &&
    result.ayahCountMismatches === 0 && result.markerTokensStoredAsWords === 0 &&
    result.patternOccurrenceMismatches === 0;
  process.stdout.write(`Quran database verification: ${JSON.stringify({ passed, ...result })}\n`);
  if (!passed) process.exitCode = 1;
} finally {
  db.close();
}
