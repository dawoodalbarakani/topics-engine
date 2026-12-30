import { describe, expect, it } from "vitest";
import { createTaxonomy, createTaxonomyNode, moveTaxonomyNode } from "./taxonomy";

const now = new Date("2026-12-30T00:00:00.000Z");

describe("taxonomy domain", () => {
  it("creates a draft taxonomy with a stable ID", () => {
    expect(createTaxonomy({ id: "subjects-v1", name: "  Subject   Index ", now })).toMatchObject({
      id: "subjects-v1",
      name: "Subject Index",
      status: "draft",
    });
  });

  it("creates root and child nodes with stable taxonomy identity", () => {
    const root = createTaxonomyNode({ id: "root", taxonomyId: "subjects-v1", name: "Science", now });
    const child = createTaxonomyNode({
      id: "physics", taxonomyId: "subjects-v1", parentId: root.id, name: "Physics", position: 2, now,
    });
    expect(child).toMatchObject({ id: "physics", taxonomyId: "subjects-v1", parentId: "root", position: 2 });
  });

  it("rejects self-parenting and invalid node positions", () => {
    expect(() => createTaxonomyNode({
      id: "root", taxonomyId: "t-1", parentId: "root", name: "Root", now,
    })).toThrow("A taxonomy node cannot be its own parent");
    expect(() => createTaxonomyNode({
      id: "root", taxonomyId: "t-1", name: "Root", position: -1, now,
    })).toThrow("Node position must be a non-negative integer");
  });

  it("moves a node within its taxonomy", () => {
    const node = createTaxonomyNode({ id: "child", taxonomyId: "t-1", name: "Child", now });
    expect(moveTaxonomyNode(node, {
      parentId: "parent", parentTaxonomyId: "t-1", descendantIds: [],
    }, now)).toMatchObject({ parentId: "parent" });
  });

  it("rejects cross-taxonomy moves and cycles", () => {
    const node = createTaxonomyNode({ id: "parent", taxonomyId: "t-1", name: "Parent", now });
    expect(() => moveTaxonomyNode(node, {
      parentId: "foreign", parentTaxonomyId: "t-2", descendantIds: [],
    }, now)).toThrow("Parent node must belong to the same taxonomy");
    expect(() => moveTaxonomyNode(node, {
      parentId: "child", parentTaxonomyId: "t-1", descendantIds: ["child", "grandchild"],
    }, now)).toThrow("Moving this node would create a taxonomy cycle");
  });
});
