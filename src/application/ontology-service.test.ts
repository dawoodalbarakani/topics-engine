import { describe, expect, it } from "vitest";
import type { OntologyRepository } from "../db/ontology-repository";
import type { Ontology, OntologyConcept, OntologyRelation, OntologyRelationType } from "../domain/ontology";
import { createOntologyService } from "./ontology-service";

function memoryRepository(): OntologyRepository {
  const ontologies = new Map<string, Ontology>();
  const concepts = new Map<string, OntologyConcept>();
  const types = new Map<string, OntologyRelationType>();
  const relations = new Map<string, OntologyRelation>();
  return {
    createOntology(v) { ontologies.set(v.id, v); },
    findOntology(id) { return ontologies.get(id) ?? null; },
    listOntologies() { return [...ontologies.values()]; },
    createConcept(v) { concepts.set(v.id, v); },
    findConcept(id) { return concepts.get(id) ?? null; },
    listConcepts(id) { return [...concepts.values()].filter(v => v.ontologyId === id); },
    createRelationType(v) { types.set(v.id, v); },
    findRelationType(id) { return types.get(id) ?? null; },
    listRelationTypes(id) { return [...types.values()].filter(v => v.ontologyId === id); },
    createRelation(v) { relations.set(v.id, v); },
    listRelationsForConcept(id, conceptId) {
      return [...relations.values()].filter(v => v.ontologyId === id &&
        (v.subjectConceptId === conceptId || v.objectConceptId === conceptId));
    },
  };
}

describe("Ontology application service", () => {
  it("creates concepts and typed relations inside one ontology", () => {
    const service = createOntologyService(memoryRepository());
    service.create({ id: "bio", name: "Biology" });
    service.createConcept({ id: "animal", ontologyId: "bio", preferredLabel: "Animal" });
    service.createConcept({ id: "mammal", ontologyId: "bio", preferredLabel: "Mammal" });
    service.createRelationType({ id: "is-a", ontologyId: "bio", code: "is_a", label: "is a", transitive: true });
    service.createRelation({
      id: "r1", ontologyId: "bio", relationTypeId: "is-a",
      subjectConceptId: "mammal", objectConceptId: "animal",
    });
    expect(service.listRelationsForConcept("bio", "animal")).toHaveLength(1);
  });

  it("rejects cross-ontology relation endpoints", () => {
    const service = createOntologyService(memoryRepository());
    service.create({ id: "a", name: "A" });
    service.create({ id: "b", name: "B" });
    service.createConcept({ id: "a1", ontologyId: "a", preferredLabel: "A1" });
    service.createConcept({ id: "b1", ontologyId: "b", preferredLabel: "B1" });
    service.createRelationType({ id: "rel", ontologyId: "a", code: "related_to", label: "related to" });
    expect(() => service.createRelation({
      id: "r", ontologyId: "a", relationTypeId: "rel",
      subjectConceptId: "a1", objectConceptId: "b1",
    })).toThrow("same ontology");
  });

  it("rejects inverse relation types from another ontology", () => {
    const service = createOntologyService(memoryRepository());
    service.create({ id: "a", name: "A" });
    service.create({ id: "b", name: "B" });
    service.createRelationType({ id: "inverse", ontologyId: "b", code: "inverse", label: "inverse" });
    expect(() => service.createRelationType({
      id: "forward", ontologyId: "a", code: "forward", label: "forward",
      inverseRelationTypeId: "inverse",
    })).toThrow("same ontology");
  });
});
