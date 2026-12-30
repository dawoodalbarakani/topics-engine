import { describe, expect, it } from "vitest";
import {
  assignTopicSchema,
  createTaxonomyNodeSchema,
  createTaxonomySchema,
  moveTaxonomyNodeSchema,
} from "./taxonomy-schemas";

describe("taxonomy API schemas", () => {
  it("validates taxonomy identities and names", () => {
    expect(createTaxonomySchema.safeParse({ id: "scheme-1", name: "Subjects" }).success).toBe(true);
    expect(createTaxonomySchema.safeParse({ id: " ", name: "Subjects" }).success).toBe(false);
  });

  it("validates node parent, label, and non-negative position", () => {
    expect(createTaxonomyNodeSchema.safeParse({
      id: "node-1", parentId: null, name: "Science", position: 0,
    }).success).toBe(true);
    expect(createTaxonomyNodeSchema.safeParse({
      id: "node-1", name: "Science", position: -1,
    }).success).toBe(false);
  });

  it("allows promoting a node to root and rejects unknown move fields", () => {
    expect(moveTaxonomyNodeSchema.safeParse({ parentId: null }).success).toBe(true);
    expect(moveTaxonomyNodeSchema.safeParse({ parentId: null, taxonomyId: "wrong" }).success).toBe(false);
  });

  it("requires a stable topic ID for placement", () => {
    expect(assignTopicSchema.safeParse({ topicId: "topic-1" }).success).toBe(true);
    expect(assignTopicSchema.safeParse({ topicId: "" }).success).toBe(false);
  });
});
