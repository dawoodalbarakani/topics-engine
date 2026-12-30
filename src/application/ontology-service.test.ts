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
    listRelations(id) { return [...relations.values()].filter(v => v.ontologyId === id); },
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
    expect(service.listRelationsForConcept("bio", "animal")[0].reviewStatus).toBe("proposed");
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

  it("builds an ontology graph with explicit and non-persisted transitive, inverse, and symmetric edges", () => {
    const service = createOntologyService(memoryRepository());
    service.create({ id: "graph", name: "Graph" });
    for (const [id, preferredLabel] of [
      ["a", "المفهوم أ"], ["b", "المفهوم ب"], ["c", "المفهوم ج"],
    ]) service.createConcept({ id, ontologyId: "graph", preferredLabel });

    service.createRelationType({
      id: "is-a", ontologyId: "graph", code: "is_a", label: "أعمّ من", transitive: true,
    });
    service.createRelationType({
      id: "part-of", ontologyId: "graph", code: "part_of", label: "جزء من",
    });
    service.createRelationType({
      id: "has-part", ontologyId: "graph", code: "has_part", label: "يحتوي على",
      inverseRelationTypeId: "part-of",
    });
    service.createRelationType({
      id: "related", ontologyId: "graph", code: "related_to", label: "مرتبط بـ", symmetric: true,
    });
    service.createRelation({
      id: "r1", ontologyId: "graph", relationTypeId: "is-a", subjectConceptId: "a", objectConceptId: "b", reviewStatus: "approved",
      provenance: "curated",
    });
    service.createRelation({
      id: "r2", ontologyId: "graph", relationTypeId: "is-a", subjectConceptId: "b", objectConceptId: "c", reviewStatus: "approved",
      provenance: "curated",
    });
    service.createRelation({
      id: "r3", ontologyId: "graph", relationTypeId: "has-part", subjectConceptId: "a", objectConceptId: "b", reviewStatus: "approved",
    });
    service.createRelation({
      id: "r4", ontologyId: "graph", relationTypeId: "related", subjectConceptId: "b", objectConceptId: "c", reviewStatus: "approved",
    });

    service.createRelation({
      id: "r5", ontologyId: "graph", relationTypeId: "related",
      subjectConceptId: "a", objectConceptId: "c",
    });

    const graph = service.getGraph("graph");
    expect(graph.nodes).toHaveLength(3);
    expect(graph.edges).toContainEqual(expect.objectContaining({
      id: "r1", subjectConceptId: "a", objectConceptId: "b", inferred: false,
    }));
    expect(graph.edges).toContainEqual(expect.objectContaining({
      relationTypeId: "is-a", subjectConceptId: "a", objectConceptId: "c",
      inferred: true, inference: "transitive", evidenceRelationIds: ["r1", "r2"],
    }));
    expect(graph.edges).toContainEqual(expect.objectContaining({
      relationTypeId: "part-of", subjectConceptId: "b", objectConceptId: "a",
      inferred: true, inference: "inverse", evidenceRelationIds: ["r3"],
    }));
    expect(graph.edges).not.toContainEqual(expect.objectContaining({
      relationTypeId: "related", subjectConceptId: "c", objectConceptId: "a", inferred: true,
    }));
    expect(graph.edges).toContainEqual(expect.objectContaining({
      relationTypeId: "related", subjectConceptId: "c", objectConceptId: "b",
      inferred: true, inference: "symmetric", evidenceRelationIds: ["r4"],
    }));
  });

});
