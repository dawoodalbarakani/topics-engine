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
      return repository.createConcept
        ? (() => {
          const value = createOntologyConcept(input);
          repository.createConcept(value);
          return value;
        })()
        : createOntologyConcept(input);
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
