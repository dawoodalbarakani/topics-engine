import { describe, expect, it } from "vitest";
import {
  createOntology, createOntologyConcept, createOntologyRelation,
  createOntologyRelationType,
} from "./ontology";

describe("Ontology domain", () => {
  it("creates a stable ontology and concept identity", () => {
    const ontology = createOntology({ id: "bio", name: "Biological Ontology" });
    const concept = createOntologyConcept({
      id: "organism", ontologyId: ontology.id, topicId: "topic-organism",
      preferredLabel: "Organism",
    });
    expect(concept).toMatchObject({ id: "organism", ontologyId: "bio", topicId: "topic-organism" });
  });

  it("normalizes relation codes and models symmetric and transitive properties", () => {
    const relation = createOntologyRelationType({
      id: "part-of", ontologyId: "bio", code: "PART_OF", label: "part of",
      transitive: true,
    });
    expect(relation).toMatchObject({ code: "part_of", symmetric: false, transitive: true });
  });

  it("rejects malformed relation codes and contradictory inverse configuration", () => {
    expect(() => createOntologyRelationType({
      id: "bad", ontologyId: "bio", code: "Part Of", label: "bad",
    })).toThrow("Relation code");
    expect(() => createOntologyRelationType({
      id: "same", ontologyId: "bio", code: "related_to", label: "related",
      symmetric: true, inverseRelationTypeId: "other",
    })).toThrow("symmetric relation");
  });

  it("rejects self-relations unless the relation type explicitly permits them", () => {
    const type = createOntologyRelationType({
      id: "located-in", ontologyId: "bio", code: "located_in", label: "located in",
    });
    expect(() => createOntologyRelation({
      id: "r1", ontologyId: "bio", relationType: type,
      subjectConceptId: "x", objectConceptId: "x",
    })).toThrow("Self-relations");
  });

  it("validates relation ontology ownership and confidence bounds", () => {
    const type = createOntologyRelationType({
      id: "is-a", ontologyId: "bio", code: "is_a", label: "is a",
    });
    expect(() => createOntologyRelation({
      id: "r1", ontologyId: "other", relationType: type,
      subjectConceptId: "a", objectConceptId: "b",
    })).toThrow("same ontology");
    expect(() => createOntologyRelation({
      id: "r2", ontologyId: "bio", relationType: type,
      subjectConceptId: "a", objectConceptId: "b", confidence: 1.2,
    })).toThrow("between 0 and 1");
  });
});
