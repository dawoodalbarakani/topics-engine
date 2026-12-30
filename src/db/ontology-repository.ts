import { randomUUID } from "node:crypto";
import { and, asc, eq, or } from "drizzle-orm";
import type {
  Ontology, OntologyConcept, OntologyRelation, OntologyRelationType,
} from "../domain/ontology";
import { createSqliteDatabase } from "./client";
import { sqliteSchema } from "./schema/sqlite";

type SqliteDatabase = ReturnType<typeof createSqliteDatabase>;

export interface OntologyRepository {
  createOntology(value: Ontology): void;
  findOntology(id: string): Ontology | null;
  listOntologies(): Ontology[];
  createConcept(value: OntologyConcept): void;
  findConcept(id: string): OntologyConcept | null;
  listConcepts(ontologyId: string): OntologyConcept[];
  createRelationType(value: OntologyRelationType): void;
  findRelationType(id: string): OntologyRelationType | null;
  listRelationTypes(ontologyId: string): OntologyRelationType[];
  createRelation(value: OntologyRelation): void;
  listRelations(ontologyId: string): OntologyRelation[];
  listRelationsForConcept(ontologyId: string, conceptId: string): OntologyRelation[];
}

export function createSqliteOntologyRepository(db: SqliteDatabase): OntologyRepository {
  return {
    createOntology(value) {
      db.insert(sqliteSchema.ontologies).values(value).run();
    },
    findOntology(id) {
      return db.select().from(sqliteSchema.ontologies)
        .where(eq(sqliteSchema.ontologies.id, id)).get() ?? null;
    },
    listOntologies() {
      return db.select().from(sqliteSchema.ontologies)
        .orderBy(asc(sqliteSchema.ontologies.name)).all();
    },
    createConcept(value) {
      db.insert(sqliteSchema.ontologyConcepts).values(value).run();
    },
    findConcept(id) {
      return db.select().from(sqliteSchema.ontologyConcepts)
        .where(eq(sqliteSchema.ontologyConcepts.id, id)).get() ?? null;
    },
    listConcepts(ontologyId) {
      return db.select().from(sqliteSchema.ontologyConcepts)
        .where(eq(sqliteSchema.ontologyConcepts.ontologyId, ontologyId))
        .orderBy(asc(sqliteSchema.ontologyConcepts.preferredLabel)).all();
    },
    createRelationType(value) {
      db.insert(sqliteSchema.ontologyRelationTypes).values(value).run();
    },
    findRelationType(id) {
      return db.select().from(sqliteSchema.ontologyRelationTypes)
        .where(eq(sqliteSchema.ontologyRelationTypes.id, id)).get() ?? null;
    },
    listRelationTypes(ontologyId) {
      return db.select().from(sqliteSchema.ontologyRelationTypes)
        .where(eq(sqliteSchema.ontologyRelationTypes.ontologyId, ontologyId))
        .orderBy(asc(sqliteSchema.ontologyRelationTypes.code)).all();
    },
    createRelation(value) {
      db.transaction((tx) => {
        tx.insert(sqliteSchema.ontologyRelations).values(value).run();
        tx.insert(sqliteSchema.ontologyAuditLog).values({
          id: randomUUID(), ontologyId: value.ontologyId, resourceType: "relation",
          resourceId: value.id, action: "created", actor: "api-token",
          beforeJson: null, afterJson: JSON.stringify(value), createdAt: value.createdAt,
        }).run();
      });
    },
    listRelations(ontologyId) {
      return db.select().from(sqliteSchema.ontologyRelations)
        .where(eq(sqliteSchema.ontologyRelations.ontologyId, ontologyId)).all();
    },
    listRelationsForConcept(ontologyId, conceptId) {
      return db.select().from(sqliteSchema.ontologyRelations)
        .where(and(
          eq(sqliteSchema.ontologyRelations.ontologyId, ontologyId),
          or(
            eq(sqliteSchema.ontologyRelations.subjectConceptId, conceptId),
            eq(sqliteSchema.ontologyRelations.objectConceptId, conceptId),
          ),
        ))
        .all();
    },
  };
}
