ALTER TABLE quran_words
  ADD COLUMN pattern_text TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS quran_words_pattern_idx
  ON quran_words(pattern_text);
