PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS quran_sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  license TEXT NOT NULL,
  source_url TEXT NOT NULL,
  attribution_notice TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  imported_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quran_surahs (
  surah_number INTEGER PRIMARY KEY NOT NULL CHECK(surah_number BETWEEN 1 AND 114),
  name_arabic TEXT NOT NULL,
  transliteration TEXT NOT NULL,
  name_english TEXT NOT NULL,
  revelation_type TEXT NOT NULL CHECK(revelation_type IN ('Meccan', 'Medinan')),
  revelation_order INTEGER NOT NULL CHECK(revelation_order BETWEEN 1 AND 114),
  ayah_count INTEGER NOT NULL CHECK(ayah_count > 0)
);

CREATE TABLE IF NOT EXISTS quran_ayahs (
  global_index INTEGER PRIMARY KEY NOT NULL CHECK(global_index BETWEEN 1 AND 6236),
  surah_number INTEGER NOT NULL REFERENCES quran_surahs(surah_number) ON DELETE RESTRICT,
  ayah_number INTEGER NOT NULL CHECK(ayah_number > 0),
  text_uthmani TEXT NOT NULL CHECK(length(trim(text_uthmani)) > 0),
  source_id TEXT NOT NULL REFERENCES quran_sources(id) ON DELETE RESTRICT,
  UNIQUE(surah_number, ayah_number)
);
CREATE INDEX IF NOT EXISTS quran_ayahs_surah_order_idx ON quran_ayahs(surah_number, ayah_number);
CREATE UNIQUE INDEX IF NOT EXISTS quran_ayahs_global_order_unique ON quran_ayahs(global_index);

CREATE TABLE IF NOT EXISTS quran_words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  word_index INTEGER NOT NULL CHECK(word_index > 0),
  text_uthmani TEXT NOT NULL CHECK(length(trim(text_uthmani)) > 0),
  search_text TEXT NOT NULL,
  source_word_id INTEGER NOT NULL,
  source_location TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES quran_sources(id) ON DELETE RESTRICT,
  FOREIGN KEY(surah_number, ayah_number)
    REFERENCES quran_ayahs(surah_number, ayah_number) ON DELETE CASCADE,
  UNIQUE(surah_number, ayah_number, word_index),
  UNIQUE(source_id, source_word_id)
);
CREATE INDEX IF NOT EXISTS quran_words_verse_idx ON quran_words(surah_number, ayah_number, word_index);
CREATE INDEX IF NOT EXISTS quran_words_search_idx ON quran_words(search_text);
CREATE INDEX IF NOT EXISTS quran_words_source_location_idx ON quran_words(source_location);

CREATE TABLE IF NOT EXISTS topic_ayahs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  source_reference TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(surah_number, ayah_number)
    REFERENCES quran_ayahs(surah_number, ayah_number) ON DELETE RESTRICT,
  UNIQUE(topic_id, surah_number, ayah_number)
);
CREATE INDEX IF NOT EXISTS topic_ayahs_topic_idx ON topic_ayahs(topic_id);
CREATE INDEX IF NOT EXISTS topic_ayahs_ayah_idx ON topic_ayahs(surah_number, ayah_number);
