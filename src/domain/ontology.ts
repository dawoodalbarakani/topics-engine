export class OntologyDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OntologyDomainError";
  }
}

export interface Ontology {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OntologyConcept {
  id: string;
  ontologyId: string;
  topicId: string | null;
  preferredLabel: string;
  definition: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OntologyRelationType {
  id: string;
  ontologyId: string;
  code: string;
  label: string;
  description: string | null;
  symmetric: boolean;
  transitive: boolean;
  allowSelfRelation: boolean;
  inverseRelationTypeId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type OntologyRelationReviewStatus = "proposed" | "approved" | "rejected" | "deprecated";

export interface OntologyRelation {
  id: string;
  ontologyId: string;
  relationTypeId: string;
  subjectConceptId: string;
  objectConceptId: string;
  confidence: number | null;
  provenance: string | null;
  reviewStatus: OntologyRelationReviewStatus;
  createdAt: Date;
}

function requiredText(value: string, field: string): string {
  const normalized = value.trim().replace(/\s+/gu, " ");
  if (!normalized) throw new OntologyDomainError(`${field} is required`);
  return normalized;
}

function validDate(value: Date): Date {
  const result = new Date(value.getTime());
  if (Number.isNaN(result.getTime())) throw new OntologyDomainError("Date is invalid");
  return result;
}

export function createOntology(input: {
  id: string; name: string; description?: string | null; now?: Date;
}): Ontology {
  const now = validDate(input.now ?? new Date());
  return {
    id: requiredText(input.id, "Ontology ID"),
    name: requiredText(input.name, "Ontology name"),
    description: input.description?.trim() || null,
    createdAt: now,
    updatedAt: new Date(now.getTime()),
  };
}

export function createOntologyConcept(input: {
  id: string; ontologyId: string; topicId?: string | null; preferredLabel: string;
  definition?: string | null; now?: Date;
}): OntologyConcept {
  const now = validDate(input.now ?? new Date());
  return {
    id: requiredText(input.id, "Concept ID"),
    ontologyId: requiredText(input.ontologyId, "Ontology ID"),
    topicId: input.topicId ? requiredText(input.topicId, "Topic ID") : null,
    preferredLabel: requiredText(input.preferredLabel, "Preferred label"),
    definition: input.definition?.trim() || null,
    createdAt: now,
    updatedAt: new Date(now.getTime()),
  };
}

export function createOntologyRelationType(input: {
  id: string; ontologyId: string; code: string; label: string; description?: string | null;
  symmetric?: boolean; transitive?: boolean; allowSelfRelation?: boolean;
  inverseRelationTypeId?: string | null; now?: Date;
}): OntologyRelationType {
  const now = validDate(input.now ?? new Date());
  const code = requiredText(input.code, "Relation code").toLowerCase();
  if (!/^[a-z][a-z0-9_:-]*$/u.test(code)) {
    throw new OntologyDomainError("Relation code must start with a letter and contain only lowercase letters, digits, _, :, or -");
  }
  if (input.symmetric && input.inverseRelationTypeId) {
    throw new OntologyDomainError("A symmetric relation cannot declare a separate inverse relation type");
  }
  if (input.inverseRelationTypeId === input.id) {
    throw new OntologyDomainError("A relation type cannot be its own inverse");
  }
  return {
    id: requiredText(input.id, "Relation type ID"),
    ontologyId: requiredText(input.ontologyId, "Ontology ID"),
    code,
    label: requiredText(input.label, "Relation label"),
    description: input.description?.trim() || null,
    symmetric: input.symmetric ?? false,
    transitive: input.transitive ?? false,
    allowSelfRelation: input.allowSelfRelation ?? false,
    inverseRelationTypeId: input.inverseRelationTypeId ?? null,
    createdAt: now,
    updatedAt: new Date(now.getTime()),
  };
}

export function createOntologyRelation(input: {
  id: string; ontologyId: string; relationType: OntologyRelationType;
  subjectConceptId: string; objectConceptId: string; confidence?: number | null;
  provenance?: string | null; reviewStatus?: OntologyRelationReviewStatus; now?: Date;
}): OntologyRelation {
  const subjectConceptId = requiredText(input.subjectConceptId, "Subject concept ID");
  const objectConceptId = requiredText(input.objectConceptId, "Object concept ID");
  if (input.relationType.ontologyId !== input.ontologyId) {
    throw new OntologyDomainError("Relation type must belong to the same ontology");
  }
  if (subjectConceptId === objectConceptId && !input.relationType.allowSelfRelation) {
    throw new OntologyDomainError("Self-relations are not allowed for this relation type");
  }
  const confidence = input.confidence ?? null;
  if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
    throw new OntologyDomainError("Confidence must be between 0 and 1");
  }
  return {
    id: requiredText(input.id, "Relation ID"),
    ontologyId: requiredText(input.ontologyId, "Ontology ID"),
    relationTypeId: input.relationType.id,
    subjectConceptId,
    objectConceptId,
    confidence,
    provenance: input.provenance?.trim() || null,
    reviewStatus: input.reviewStatus ?? "proposed",
    createdAt: validDate(input.now ?? new Date()),
  };
}
