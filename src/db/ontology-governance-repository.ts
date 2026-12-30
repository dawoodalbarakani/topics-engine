import { and, asc, desc, eq } from "drizzle-orm";
import type { createSqliteDatabase } from "./client";
import { sqliteSchema } from "./schema/sqlite";

type Db = ReturnType<typeof createSqliteDatabase>;
export type EvidenceKind = "document" | "url" | "quran_ayah" | "citation" | "manual_note" | "import";
export type ReviewStatus = "proposed" | "approved" | "rejected" | "deprecated";
export type Evidence = typeof sqliteSchema.ontologyEvidenceSources.$inferSelect;
export type AuditEvent = typeof sqliteSchema.ontologyAuditLog.$inferSelect;

export interface GovernanceRepository {
  createEvidence(value: typeof sqliteSchema.ontologyEvidenceSources.$inferInsert): void;
  listEvidence(ontologyId: string): Evidence[];
  attachEvidence(value: typeof sqliteSchema.ontologyRelationEvidence.$inferInsert): void;
  listRelationEvidence(relationId: string): Array<{ evidence: Evidence; attachedBy: string; attachedAt: Date }>;
  findRelation(ontologyId: string, relationId: string): typeof sqliteSchema.ontologyRelations.$inferSelect | null;
  reviewRelation(ontologyId: string, relationId: string, status: ReviewStatus, actor: string, auditId: string, now: Date): void;
  listAudit(ontologyId: string, limit: number): AuditEvent[];
}

export function createSqliteOntologyGovernanceRepository(db: Db): GovernanceRepository {
  return {
    createEvidence(value) { db.insert(sqliteSchema.ontologyEvidenceSources).values(value).run(); },
    listEvidence(ontologyId) {
      return db.select().from(sqliteSchema.ontologyEvidenceSources)
        .where(eq(sqliteSchema.ontologyEvidenceSources.ontologyId, ontologyId))
        .orderBy(desc(sqliteSchema.ontologyEvidenceSources.createdAt)).all();
    },
    attachEvidence(value) { db.insert(sqliteSchema.ontologyRelationEvidence).values(value).run(); },
    listRelationEvidence(relationId) {
      return db.select({
        evidence: sqliteSchema.ontologyEvidenceSources,
        attachedBy: sqliteSchema.ontologyRelationEvidence.attachedBy,
        attachedAt: sqliteSchema.ontologyRelationEvidence.attachedAt,
      }).from(sqliteSchema.ontologyRelationEvidence)
        .innerJoin(sqliteSchema.ontologyEvidenceSources, eq(
          sqliteSchema.ontologyRelationEvidence.evidenceId, sqliteSchema.ontologyEvidenceSources.id,
        )).where(eq(sqliteSchema.ontologyRelationEvidence.relationId, relationId))
        .orderBy(asc(sqliteSchema.ontologyRelationEvidence.attachedAt)).all();
    },
    findRelation(ontologyId, relationId) {
      return db.select().from(sqliteSchema.ontologyRelations).where(and(
        eq(sqliteSchema.ontologyRelations.ontologyId, ontologyId),
        eq(sqliteSchema.ontologyRelations.id, relationId),
      )).get() ?? null;
    },
    reviewRelation(ontologyId, relationId, status, actor, auditId, now) {
      const relation = this.findRelation(ontologyId, relationId);
      if (!relation) throw new Error("Relation not found");
      db.transaction((tx) => {
        tx.update(sqliteSchema.ontologyRelations).set({ reviewStatus: status })
          .where(and(eq(sqliteSchema.ontologyRelations.ontologyId, ontologyId),
            eq(sqliteSchema.ontologyRelations.id, relationId))).run();
        tx.insert(sqliteSchema.ontologyAuditLog).values({
          id: auditId, ontologyId, resourceType: "relation", resourceId: relationId,
          action: "review_status_changed", actor, beforeJson: JSON.stringify({ reviewStatus: relation.reviewStatus }),
          afterJson: JSON.stringify({ reviewStatus: status }), createdAt: now,
        }).run();
      });
    },
    listAudit(ontologyId, limit) {
      return db.select().from(sqliteSchema.ontologyAuditLog)
        .where(eq(sqliteSchema.ontologyAuditLog.ontologyId, ontologyId))
        .orderBy(desc(sqliteSchema.ontologyAuditLog.createdAt)).limit(limit).all();
    },
  };
}
