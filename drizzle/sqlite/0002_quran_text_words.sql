CREATE TABLE quran_sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  license TEXT NOT NULL,
  source_url TEXT NOT NULL,
  attribution_notice TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  imported_at TEXT NOT NULL
);

CREATE TABLE quran_surahs (
  surah_number INTEGER PRIMARY KEY NOT NULL CHECK(surah_number BETWEEN 1 AND 114),
  name_arabic TEXT NOT NULL,
  transliteration TEXT NOT NULL,
  name_english TEXT NOT NULL,
  revelation_type TEXT NOT NULL CHECK(revelation_type IN ('Meccan', 'Medinan')),
  revelation_order INTEGER NOT NULL,
  ayah_count INTEGER NOT NULL CHECK(ayah_count > 0)
);

CREATE TABLE quran_ayahs (
  global_index INTEGER PRIMARY KEY NOT NULL,
  surah_number INTEGER NOT NULL REFERENCES quran_surahs(surah_number) ON DELETE RESTRICT,
  ayah_number INTEGER NOT NULL CHECK(ayah_number > 0),
  text_uthmani TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES quran_sources(id) ON DELETE RESTRICT,
  UNIQUE(surah_number, ayah_number)
);

CREATE INDEX quran_ayahs_surah_order_idx ON quran_ayahs(surah_number, ayah_number);

CREATE TABLE quran_words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  word_index INTEGER NOT NULL CHECK(word_index > 0),
  text_uthmani TEXT NOT NULL,
  search_text TEXT NOT NULL,
  FOREIGN KEY(surah_number, ayah_number)
    REFERENCES quran_ayahs(surah_number, ayah_number) ON DELETE CASCADE,
  UNIQUE(surah_number, ayah_number, word_index)
);

CREATE INDEX quran_words_verse_idx ON quran_words(surah_number, ayah_number, word_index);
CREATE INDEX quran_words_search_idx ON quran_words(search_text);

CREATE TABLE topic_ayahs (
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

CREATE INDEX topic_ayahs_topic_idx ON topic_ayahs(topic_id);
CREATE INDEX topic_ayahs_ayah_idx ON topic_ayahs(surah_number, ayah_number);

CREATE VIRTUAL TABLE quran_ayahs_fts USING fts5(
  text_uthmani,
  content='quran_ayahs',
  content_rowid='global_index',
  tokenize='unicode61'
);

CREATE TRIGGER quran_ayahs_fts_insert AFTER INSERT ON quran_ayahs BEGIN
  INSERT INTO quran_ayahs_fts(rowid, text_uthmani) VALUES (new.global_index, new.text_uthmani);
END;

CREATE TRIGGER quran_ayahs_fts_delete AFTER DELETE ON quran_ayahs BEGIN
  INSERT INTO quran_ayahs_fts(quran_ayahs_fts, rowid, text_uthmani)
  VALUES ('delete', old.global_index, old.text_uthmani);
END;

CREATE TRIGGER quran_ayahs_fts_update AFTER UPDATE OF text_uthmani ON quran_ayahs BEGIN
  INSERT INTO quran_ayahs_fts(quran_ayahs_fts, rowid, text_uthmani)
  VALUES ('delete', old.global_index, old.text_uthmani);
  INSERT INTO quran_ayahs_fts(rowid, text_uthmani) VALUES (new.global_index, new.text_uthmani);
END;
