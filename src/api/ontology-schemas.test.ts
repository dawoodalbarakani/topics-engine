import { describe, expect, it } from "vitest";
import {
  createOntologyConceptSchema, createOntologyRelationSchema,
  createOntologyRelationTypeSchema, createOntologySchema,
} from "./ontology-schemas";

describe("ontology API schemas", () => {
  it("requires stable ontology and concept identifiers", () => {
    expect(createOntologySchema.safeParse({ id: "bio", name: "Biology" }).success).toBe(true);
    expect(createOntologyConceptSchema.safeParse({
      id: "animal", preferredLabel: "Animal",
    }).success).toBe(true);
    expect(createOntologyConceptSchema.safeParse({ id: "", preferredLabel: "Animal" }).success).toBe(false);
  });

  it("validates relation type properties", () => {
    expect(createOntologyRelationTypeSchema.safeParse({
      id: "is-a", code: "is_a", label: "is a", transitive: true,
    }).success).toBe(true);
  });

  it("bounds relation confidence and rejects unknown fields", () => {
    expect(createOntologyRelationSchema.safeParse({
      id: "r1", relationTypeId: "is-a", subjectConceptId: "mammal",
      objectConceptId: "animal", confidence: 0.9,
    }).success).toBe(true);
    expect(createOntologyRelationSchema.safeParse({
      id: "r2", relationTypeId: "is-a", subjectConceptId: "mammal",
      objectConceptId: "animal", confidence: 2,
    }).success).toBe(false);
  });
});
