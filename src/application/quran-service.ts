import { normalizeQuranSearchText } from "../domain/quran";
import { createSqliteQuranRepository } from "../db/quran-repository";
import type { createSqliteDatabase } from "../db/client";

export class QuranAyahNotFoundError extends Error {
  constructor(surah: number, ayah: number) {
    super(`Quran ayah ${surah}:${ayah} was not found`);
    this.name = "QuranAyahNotFoundError";
  }
}

export function createQuranService(db: ReturnType<typeof createSqliteDatabase>) {
  const repository = createSqliteQuranRepository(db);
  return {
    listSurahs() {
      return repository.listSurahs();
    },
    getAyah(surahNumber: number, ayahNumber: number) {
      const result = repository.getAyah(surahNumber, ayahNumber);
      if (!result) throw new QuranAyahNotFoundError(surahNumber, ayahNumber);
      return result;
    },
    search(query: string, limit = 30) {
      const normalized = normalizeQuranSearchText(query);
      if (!normalized) return [];
      return repository.searchWords(normalized, Math.max(1, Math.min(limit, 100)));
    },
    patterns(gramSize = 2, limit = 50) {
      const size = Math.max(2, Math.min(5, Math.trunc(gramSize)));
      const count = Math.max(1, Math.min(100, Math.trunc(limit)));
      return repository.listRepeatedNgrams(size, count);
    },
    analyzeSequence(query: string, limit = 100) {
      const normalized = normalizeQuranSearchText(query);
      const tokens = normalized.split(/\\s+/u).filter(Boolean).slice(0, 6);
      if (!tokens.length) return { query: normalized, tokens, totalOccurrences: 0, surahDistribution: [], occurrences: [] };
      return { query: normalized, tokens, ...repository.analyzeSequence(tokens, Math.max(1, Math.min(limit, 100))) };
    },
    listAyahsForTopic(topicId: string) {
      return repository.listAyahsForTopic(topicId);
    },
  };
}
