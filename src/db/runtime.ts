import { createTopicService } from "../application/topic-service";
import { createTaxonomyService } from "../application/taxonomy-service";
import { createSqliteDatabase } from "./client";
import { createSqliteTopicRepository } from "./topic-repository";
import { createSqliteTaxonomyRepository } from "./taxonomy-repository";

const runtime = globalThis as typeof globalThis & {
  topicsDatabase?: ReturnType<typeof createSqliteDatabase>;
  topicsService?: ReturnType<typeof createTopicService>;
  taxonomyService?: ReturnType<typeof createTaxonomyService>;
};

function getDatabase() {
  if (!runtime.topicsDatabase) runtime.topicsDatabase = createSqliteDatabase();
  return runtime.topicsDatabase;
}

export function getTopicService() {
  if (!runtime.topicsService) {
    runtime.topicsService = createTopicService(createSqliteTopicRepository(getDatabase()));
  }
  return runtime.topicsService;
}

export function getTaxonomyService() {
  if (!runtime.taxonomyService) {
    runtime.taxonomyService = createTaxonomyService(createSqliteTaxonomyRepository(getDatabase()));
  }
  return runtime.taxonomyService;
}
