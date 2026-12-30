import { randomUUID } from "node:crypto";
import type { GovernanceRepository, EvidenceKind, ReviewStatus } from "../db/ontology-governance-repository";

export class GovernanceNotFoundError extends Error {}
export class GovernanceValidationError extends Error {}

const evidenceKinds: EvidenceKind[] = ["document", "url", "quran_ayah", "citation", "manual_note", "import"];
const reviewStatuses: ReviewStatus[] = ["proposed", "approved", "rejected", "deprecated"];

export function createOntologyGovernanceService(repository: GovernanceRepository) {
  return {
    createEvidence(input: {
      ontologyId: string; id?: string; kind: EvidenceKind; title: string;
      uri?: string | null; locator?: string | null; excerpt?: string | null; notes?: string | null;
    }, actor = "api-token") {
      if (!evidenceKinds.includes(input.kind)) throw new GovernanceValidationError("Unsupported evidence kind");
      const title = input.title.trim();
      if (!title) throw new GovernanceValidationError("Evidence title is required");
      if (input.kind === "url" && input.uri) {
        try { const url = new URL(input.uri); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); }
        catch { throw new GovernanceValidationError("Evidence URL must use HTTP or HTTPS"); }
      }
      const value = {
        id: input.id?.trim() || randomUUID(), ontologyId: input.ontologyId, kind: input.kind,
        title, uri: input.uri?.trim() || null, locator: input.locator?.trim() || null,
        excerpt: input.excerpt?.trim() || null, notes: input.notes?.trim() || null,
        createdBy: actor, createdAt: new Date(),
      };
      repository.createEvidence(value);
      return value;
    },
    listEvidence(ontologyId: string) { return repository.listEvidence(ontologyId); },
    attachEvidence(input: { ontologyId: string; relationId: string; evidenceId: string }, actor = "api-token") {
      const relation = repository.findRelation(input.ontologyId, input.relationId);
      if (!relation) throw new GovernanceNotFoundError("Relation not found");
      const evidence = repository.listEvidence(input.ontologyId).find((item) => item.id === input.evidenceId);
      if (!evidence) throw new GovernanceNotFoundError("Evidence source not found in this ontology");
      repository.attachEvidence({
        relationId: input.relationId, evidenceId: input.evidenceId,
        attachedBy: actor, attachedAt: new Date(),
      });
      return { relationId: input.relationId, evidenceId: input.evidenceId };
    },
    listRelationEvidence(ontologyId: string, relationId: string) {
      if (!repository.findRelation(ontologyId, relationId)) throw new GovernanceNotFoundError("Relation not found");
      return repository.listRelationEvidence(relationId);
    },
    reviewRelation(input: { ontologyId: string; relationId: string; status: ReviewStatus }, actor = "api-token") {
      if (!reviewStatuses.includes(input.status)) throw new GovernanceValidationError("Unsupported review status");
      const relation = repository.findRelation(input.ontologyId, input.relationId);
      if (!relation) throw new GovernanceNotFoundError("Relation not found");
      if (relation.reviewStatus === input.status) return relation;
      repository.reviewRelation(input.ontologyId, input.relationId, input.status, actor, randomUUID(), new Date());
      return { ...relation, reviewStatus: input.status };
    },
    listAudit(ontologyId: string, limit = 100) {
      return repository.listAudit(ontologyId, Math.max(1, Math.min(500, limit)));
    },
  };
}
