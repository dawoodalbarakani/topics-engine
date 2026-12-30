import {
  createOntology, createOntologyConcept, createOntologyRelation,
  createOntologyRelationType, OntologyDomainError,
  type Ontology, type OntologyConcept, type OntologyRelation, type OntologyRelationType,
} from "../domain/ontology";
import type { OntologyRepository } from "../db/ontology-repository";

export class OntologyNotFoundError extends Error {
  constructor(id: string) { super(`Ontology "${id}" was not found`); this.name = "OntologyNotFoundError"; }
}
export class OntologyConceptNotFoundError extends Error {
  constructor(id: string) { super(`Ontology concept "${id}" was not found`); this.name = "OntologyConceptNotFoundError"; }
}
export class OntologyRelationTypeNotFoundError extends Error {
  constructor(id: string) { super(`Ontology relation type "${id}" was not found`); this.name = "OntologyRelationTypeNotFoundError"; }
}

export function createOntologyService(repository: OntologyRepository) {
  const requireOntology = (id: string): Ontology => {
    const value = repository.findOntology(id);
    if (!value) throw new OntologyNotFoundError(id);
    return value;
  };
  const requireConcept = (id: string): OntologyConcept => {
    const value = repository.findConcept(id);
    if (!value) throw new OntologyConceptNotFoundError(id);
    return value;
  };
  const requireRelationType = (id: string): OntologyRelationType => {
    const value = repository.findRelationType(id);
    if (!value) throw new OntologyRelationTypeNotFoundError(id);
    return value;
  };

  return {
    create(input: { id: string; name: string; description?: string | null }): Ontology {
      const value = createOntology(input);
      repository.createOntology(value);
      return value;
    },
    get(id: string): Ontology { return requireOntology(id); },
    list(): Ontology[] { return repository.listOntologies(); },
    createConcept(input: {
      id: string; ontologyId: string; topicId?: string | null;
      preferredLabel: string; definition?: string | null;
    }): OntologyConcept {
      requireOntology(input.ontologyId);
      const value = createOntologyConcept(input);
      repository.createConcept(value);
      return value;
    },
    listConcepts(ontologyId: string): OntologyConcept[] {
      requireOntology(ontologyId);
      return repository.listConcepts(ontologyId);
    },
    createRelationType(input: {
      id: string; ontologyId: string; code: string; label: string; description?: string | null;
      symmetric?: boolean; transitive?: boolean; allowSelfRelation?: boolean;
      inverseRelationTypeId?: string | null;
    }): OntologyRelationType {
      requireOntology(input.ontologyId);
      if (input.inverseRelationTypeId) {
        const inverse = requireRelationType(input.inverseRelationTypeId);
        if (inverse.ontologyId !== input.ontologyId) {
          throw new OntologyDomainError("Inverse relation type must belong to the same ontology");
        }
      }
      const value = createOntologyRelationType(input);
      repository.createRelationType(value);
      return value;
    },
    listRelationTypes(ontologyId: string): OntologyRelationType[] {
      requireOntology(ontologyId);
      return repository.listRelationTypes(ontologyId);
    },
    createRelation(input: {
      id: string; ontologyId: string; relationTypeId: string; subjectConceptId: string;
      objectConceptId: string; confidence?: number | null; provenance?: string | null;
      reviewStatus?: "proposed" | "approved" | "rejected" | "deprecated";
    }): OntologyRelation {
      requireOntology(input.ontologyId);
      const relationType = requireRelationType(input.relationTypeId);
      const subject = requireConcept(input.subjectConceptId);
      const object = requireConcept(input.objectConceptId);
      if (relationType.ontologyId !== input.ontologyId ||
          subject.ontologyId !== input.ontologyId || object.ontologyId !== input.ontologyId) {
        throw new OntologyDomainError("Relation type and both concepts must belong to the same ontology");
      }
      const value = createOntologyRelation({ ...input, relationType });
      repository.createRelation(value);
      return value;
    },

    getGraph(ontologyId: string) {
      requireOntology(ontologyId);
      const concepts = repository.listConcepts(ontologyId);
      const relationTypes = repository.listRelationTypes(ontologyId);
      const relations = repository.listRelations(ontologyId);
      const approvedRelations = relations.filter((relation) => relation.reviewStatus === "approved");
      const typeById = new Map(relationTypes.map((type) => [type.id, type]));
      const directKeys = new Set(
        relations.map((relation) => `${relation.relationTypeId}:${relation.subjectConceptId}:${relation.objectConceptId}`),
      );
      type GraphEdge = {
        id: string;
        ontologyId: string;
        relationTypeId: string;
        relationTypeCode: string;
        relationTypeLabel: string;
        subjectConceptId: string;
        objectConceptId: string;
        confidence: number | null;
        provenance: string | null;
        reviewStatus: "proposed" | "approved" | "rejected" | "deprecated";
        createdAt: Date;
        inferred: boolean;
        inference: "inverse" | "symmetric" | "transitive" | null;
        evidenceRelationIds: string[];
      };
      const edges: GraphEdge[] = relations.map((relation) => {
        const type = typeById.get(relation.relationTypeId)!;
        return {
          ...relation,
          relationTypeCode: type.code,
          relationTypeLabel: type.label,
          inferred: false,
          inference: null,
          evidenceRelationIds: [relation.id],
        };
      });
      const inferredKeys = new Set<string>();
      const addInferred = (
        relationTypeId: string,
        subjectConceptId: string,
        objectConceptId: string,
        inference: "inverse" | "symmetric" | "transitive",
        evidenceRelationIds: string[],
      ) => {
        const key = `${relationTypeId}:${subjectConceptId}:${objectConceptId}`;
        if (directKeys.has(key) || inferredKeys.has(key)) return;
        const type = typeById.get(relationTypeId);
        if (!type || (subjectConceptId === objectConceptId && !type.allowSelfRelation)) return;
        inferredKeys.add(key);
        edges.push({
          id: `inferred:${key}`,
          ontologyId,
          relationTypeId,
          relationTypeCode: type.code,
          relationTypeLabel: type.label,
          subjectConceptId,
          objectConceptId,
          confidence: null,
          provenance: null,
          reviewStatus: "approved",
          createdAt: new Date(0),
          inferred: true,
          inference,
          evidenceRelationIds,
        });
      };

      for (const relation of approvedRelations) {
        const type = typeById.get(relation.relationTypeId)!;
        if (type.symmetric) {
          addInferred(type.id, relation.objectConceptId, relation.subjectConceptId, "symmetric", [relation.id]);
        } else if (type.inverseRelationTypeId) {
          addInferred(type.inverseRelationTypeId, relation.objectConceptId, relation.subjectConceptId, "inverse", [relation.id]);
        }
      }

      for (const type of relationTypes.filter((item) => item.transitive)) {
        const adjacency = new Map<string, Array<{ target: string; relationId: string }>>();
        for (const relation of approvedRelations.filter((item) => item.relationTypeId === type.id)) {
          const list = adjacency.get(relation.subjectConceptId) ?? [];
          list.push({ target: relation.objectConceptId, relationId: relation.id });
          adjacency.set(relation.subjectConceptId, list);
        }
        for (const concept of concepts) {
          const visited = new Set<string>([concept.id]);
          const queue: Array<{ nodeId: string; path: string[]; depth: number }> = [
            { nodeId: concept.id, path: [], depth: 0 },
          ];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            const current = queue[cursor];
            for (const next of adjacency.get(current.nodeId) ?? []) {
              if (visited.has(next.target)) continue;
              const path = [...current.path, next.relationId];
              if (current.depth + 1 >= 1) {
                addInferred(type.id, concept.id, next.target, "transitive", path);
              }
              visited.add(next.target);
              queue.push({ nodeId: next.target, path, depth: current.depth + 1 });
            }
          }
        }
      }

      return { ontologyId, nodes: concepts, relationTypes, edges };
    },
    listRelationsForConcept(ontologyId: string, conceptId: string): OntologyRelation[] {
      requireOntology(ontologyId);
      const concept = requireConcept(conceptId);
      if (concept.ontologyId !== ontologyId) {
        throw new OntologyDomainError("Concept must belong to the requested ontology");
      }
      return repository.listRelationsForConcept(ontologyId, conceptId);
    },
  };
}
