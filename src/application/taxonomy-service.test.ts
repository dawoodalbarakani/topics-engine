import { describe, expect, it } from "vitest";
import type { TaxonomyRepository } from "../db/taxonomy-repository";
import { createTaxonomyService } from "./taxonomy-service";
import type { Taxonomy, TaxonomyNode } from "../domain/taxonomy";

function memoryRepository(): TaxonomyRepository {
  const taxonomies = new Map<string, Taxonomy>();
  const nodes = new Map<string, TaxonomyNode>();
  const assignments = new Map<string, Set<string>>();
  return {
    createTaxonomy(taxonomy) { taxonomies.set(taxonomy.id, taxonomy); },
    findTaxonomy(id) { return taxonomies.get(id) ?? null; },
    listTaxonomies() { return [...taxonomies.values()]; },
    createNode(node) {
      if (node.parentId && nodes.get(node.parentId)?.taxonomyId !== node.taxonomyId) {
        throw new Error("Parent node must belong to the same taxonomy");
      }
      nodes.set(node.id, node);
    },
    findNode(id) { return nodes.get(id) ?? null; },
    listNodes(taxonomyId) { return [...nodes.values()].filter((node) => node.taxonomyId === taxonomyId); },
    updateNode(node) { nodes.set(node.id, node); },
    assignTopic(nodeId, topicId) {
      const values = assignments.get(nodeId) ?? new Set<string>();
      if (values.has(topicId)) throw new Error("Duplicate assignment");
      values.add(topicId);
      assignments.set(nodeId, values);
    },
    unassignTopic(nodeId, topicId) { assignments.get(nodeId)?.delete(topicId); },
    listAssignedTopicIds(nodeId) { return [...(assignments.get(nodeId) ?? [])]; },
  };
}

describe("Taxonomy application service", () => {
  it("creates schemes, hierarchical nodes, and topic placements", () => {
    const service = createTaxonomyService(memoryRepository());
    service.create({ id: "scheme", name: "Subject index" });
    service.createNode({ id: "root", taxonomyId: "scheme", name: "Science" });
    service.createNode({ id: "physics", taxonomyId: "scheme", parentId: "root", name: "Physics" });
    service.assignTopic("physics", "topic-1");
    expect(service.listNodes("scheme").map((node) => node.id)).toEqual(["root", "physics"]);
    expect(service.listAssignedTopicIds("physics")).toEqual(["topic-1"]);
  });

  it("rejects moving a node under its descendant", () => {
    const service = createTaxonomyService(memoryRepository());
    service.create({ id: "scheme", name: "Subject index" });
    service.createNode({ id: "root", taxonomyId: "scheme", name: "Root" });
    service.createNode({ id: "child", taxonomyId: "scheme", parentId: "root", name: "Child" });
    expect(() => service.moveNode("root", "child")).toThrow("Moving this node would create a taxonomy cycle");
  });

  it("allows a node to become a root node", () => {
    const service = createTaxonomyService(memoryRepository());
    service.create({ id: "scheme", name: "Subject index" });
    service.createNode({ id: "root", taxonomyId: "scheme", name: "Root" });
    service.createNode({ id: "child", taxonomyId: "scheme", parentId: "root", name: "Child" });
    expect(service.moveNode("child", null).parentId).toBeNull();
  });
});
