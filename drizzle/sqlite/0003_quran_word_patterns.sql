CREATE TABLE IF NOT EXISTS quran_word_ngrams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gram_size INTEGER NOT NULL CHECK(gram_size BETWEEN 2 AND 5),
  normalized_sequence TEXT NOT NULL,
  surface_sequence TEXT NOT NULL,
  occurrence_count INTEGER NOT NULL CHECK(occurrence_count > 1),
  UNIQUE(gram_size, normalized_sequence)
);

CREATE INDEX IF NOT EXISTS quran_word_ngrams_frequency_idx
  ON quran_word_ngrams(gram_size, occurrence_count DESC);

CREATE TABLE IF NOT EXISTS quran_word_ngram_occurrences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ngram_id INTEGER NOT NULL REFERENCES quran_word_ngrams(id) ON DELETE CASCADE,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  start_word_index INTEGER NOT NULL,
  end_word_index INTEGER NOT NULL,
  FOREIGN KEY(surah_number, ayah_number)
    REFERENCES quran_ayahs(surah_number, ayah_number) ON DELETE CASCADE,
  UNIQUE(ngram_id, surah_number, ayah_number, start_word_index),
  CHECK(start_word_index > 0 AND end_word_index >= start_word_index)
);

CREATE INDEX IF NOT EXISTS quran_word_ngram_occurrences_verse_idx
  ON quran_word_ngram_occurrences(surah_number, ayah_number, start_word_index);
CREATE INDEX IF NOT EXISTS quran_word_ngram_occurrences_ngram_idx
  ON quran_word_ngram_occurrences(ngram_id);
