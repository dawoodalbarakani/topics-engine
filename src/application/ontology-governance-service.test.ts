import { describe, expect, it } from "vitest";
import type { GovernanceRepository, Evidence, AuditEvent } from "../db/ontology-governance-repository";
import { createOntologyGovernanceService } from "./ontology-governance-service";

function memoryRepository(): GovernanceRepository {
  const evidence: Evidence[] = [];
  const audit: AuditEvent[] = [];
  let relation: Record<string, unknown> | null = {
    id: "r1", ontologyId: "bio", reviewStatus: "proposed",
  };
  return {
    createEvidence(value) {
      evidence.push(value as Evidence);
    },
    listEvidence(ontologyId) { return evidence.filter((item) => item.ontologyId === ontologyId); },
    attachEvidence() {},
    listRelationEvidence() { return []; },
    findRelation(ontologyId, relationId) {
      return relation?.ontologyId === ontologyId && relation.id === relationId
        ? relation as unknown as ReturnType<GovernanceRepository["findRelation"]>
        : null;
    },
    reviewRelation(_ontologyId, _relationId, status, _actor, _auditId, _now) {
      relation = { ...relation, reviewStatus: status };
    },
    listAudit() { return audit; },
  };
}

describe("Ontology governance service", () => {
  it("creates typed evidence sources and normalizes optional values", () => {
    const service = createOntologyGovernanceService(memoryRepository());
    const evidence = service.createEvidence({
      ontologyId: "bio", kind: "manual_note", title: "  Primary source  ", notes: "  reviewed  ",
    });
    expect(evidence.title).toBe("Primary source");
    expect(evidence.notes).toBe("reviewed");
    expect(evidence.createdBy).toBe("api-token");
  });

  it("rejects non-HTTP evidence URLs", () => {
    const service = createOntologyGovernanceService(memoryRepository());
    expect(() => service.createEvidence({
      ontologyId: "bio", kind: "url", title: "Unsafe", uri: "javascript:alert(1)",
    })).toThrow("HTTP or HTTPS");
  });

  it("requires evidence and relation to belong to the same ontology", () => {
    const service = createOntologyGovernanceService(memoryRepository());
    expect(() => service.attachEvidence({
      ontologyId: "other", relationId: "r1", evidenceId: "missing",
    })).toThrow("Relation not found");
  });

  it("validates relation review status", () => {
    const service = createOntologyGovernanceService(memoryRepository());
    expect(() => service.reviewRelation({
      ontologyId: "bio", relationId: "r1", status: "invalid" as never,
    })).toThrow("Unsupported review status");
  });
});
