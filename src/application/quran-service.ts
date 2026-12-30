import { normalizeQuranPatternText, normalizeQuranSearchText } from "../domain/quran";
import { createSqliteQuranRepository } from "../db/quran-repository";
import type { createSqliteDatabase } from "../db/client";

export class QuranSequenceQueryError extends Error {
  constructor() { super("Sequence analysis requires between 2 and 6 words"); this.name = "QuranSequenceQueryError"; }
}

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
    analytics(limit = 30) {
      const boundedLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
      return {
        overview: repository.getCorpusOverview(),
        frequentWords: repository.listFrequentWords(boundedLimit),
        surahs: repository.listSurahProfiles(),
        lexicalSimilarities: repository.listSurahLexicalSimilarities(30),
        topicSurahCoverage: repository.listTopicSurahCoverage(boundedLimit),
        topicOverlaps: repository.listTopicOverlaps(boundedLimit).map((overlap) => ({
          ...overlap,
          evidence: repository.listTopicOverlapEvidence(
            overlap.firstTopicId,
            overlap.secondTopicId,
            overlap.source,
            3,
          ),
        })),
      };
    },
    relationships(limit = 30) {
      const boundedLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
      const topicOverlaps = repository.listTopicOverlaps(boundedLimit);
      return {
        topicSurahCoverage: repository.listTopicSurahCoverage(boundedLimit),
        topicOverlaps: topicOverlaps.map((overlap) => ({
          ...overlap,
          evidence: repository.listTopicOverlapEvidence(
            overlap.firstTopicId,
            overlap.secondTopicId,
            overlap.source,
            3,
          ),
        })),
      };
    },
    wordFrequency(word: string) {
      const normalized = normalizeQuranSearchText(word);
      if (!normalized || normalized.includes(" ")) throw new QuranSequenceQueryError();
      return repository.wordFrequency(normalized);
    },
    patterns(gramSize = 2, limit = 50) {
      const size = Math.max(2, Math.min(5, Math.trunc(gramSize)));
      const count = Math.max(1, Math.min(100, Math.trunc(limit)));
      return repository.listRepeatedNgrams(size, count);
    },
    analyzeSequence(query: string, limit = 100) {
      const normalized = normalizeQuranPatternText(query);
      const tokens = normalized.split(/\s+/u).filter(Boolean).slice(0, 6);
      if (tokens.length < 2 || tokens.length > 6) throw new QuranSequenceQueryError();
      return { query: normalized, tokens, ...repository.analyzeSequence(tokens, Math.max(1, Math.min(limit, 100))) };
    },
    listAyahsForTopic(topicId: string) {
      return repository.listAyahsForTopic(topicId);
    },
  };
}
