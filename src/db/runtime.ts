import { createTopicService } from "../application/topic-service";
import { createTaxonomyService } from "../application/taxonomy-service";
import { createOntologyService } from "../application/ontology-service";
import { createOntologyGovernanceService } from "../application/ontology-governance-service";
import { createQuranService } from "../application/quran-service";
import { createSqliteDatabase } from "./client";
import { createSqliteTopicRepository } from "./topic-repository";
import { createSqliteTaxonomyRepository } from "./taxonomy-repository";
import { createSqliteOntologyRepository } from "./ontology-repository";
import { createSqliteOntologyGovernanceRepository } from "./ontology-governance-repository";

const runtime = globalThis as typeof globalThis & {
  topicsDatabase?: ReturnType<typeof createSqliteDatabase>;
  topicsService?: ReturnType<typeof createTopicService>;
  taxonomyService?: ReturnType<typeof createTaxonomyService>;
  ontologyService?: ReturnType<typeof createOntologyService>;
  ontologyGovernanceService?: ReturnType<typeof createOntologyGovernanceService>;
  quranService?: ReturnType<typeof createQuranService>;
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

export function getOntologyService() {
  if (!runtime.ontologyService) {
    runtime.ontologyService = createOntologyService(createSqliteOntologyRepository(getDatabase()));
  }
  return runtime.ontologyService;
}

export function getOntologyGovernanceService() {
  if (!runtime.ontologyGovernanceService) {
    runtime.ontologyGovernanceService = createOntologyGovernanceService(createSqliteOntologyGovernanceRepository(getDatabase()));
  }
  return runtime.ontologyGovernanceService;
}

export function getQuranService() {
  if (!runtime.quranService) runtime.quranService = createQuranService(getDatabase());
  return runtime.quranService;
}
