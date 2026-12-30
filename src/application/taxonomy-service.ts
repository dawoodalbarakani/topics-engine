import {
  createTaxonomy,
  createTaxonomyNode,
  moveTaxonomyNode,
  type Taxonomy,
  type TaxonomyNode,
} from "../domain/taxonomy";
import { TopicDomainError } from "../domain/topic";
import type { TaxonomyRepository } from "../db/taxonomy-repository";

export class TaxonomyNotFoundError extends Error {
  constructor(id: string) {
    super(`Taxonomy "${id}" was not found`);
    this.name = "TaxonomyNotFoundError";
  }
}

export class TaxonomyNodeNotFoundError extends Error {
  constructor(id: string) {
    super(`Taxonomy node "${id}" was not found`);
    this.name = "TaxonomyNodeNotFoundError";
  }
}

export function createTaxonomyService(repository: TaxonomyRepository) {
  function requireTaxonomy(id: string): Taxonomy {
    const taxonomy = repository.findTaxonomy(id);
    if (!taxonomy) throw new TaxonomyNotFoundError(id);
    return taxonomy;
  }

  function requireNode(id: string): TaxonomyNode {
    const node = repository.findNode(id);
    if (!node) throw new TaxonomyNodeNotFoundError(id);
    return node;
  }

  function descendantsOf(nodeId: string, taxonomyId: string): string[] {
    const nodes = repository.listNodes(taxonomyId);
    const descendants = new Set<string>();
    let frontier = [nodeId];
    while (frontier.length) {
      const children = nodes.filter((node) => node.parentId && frontier.includes(node.parentId));
      frontier = children.map((node) => node.id).filter((id) => !descendants.has(id));
      for (const id of frontier) descendants.add(id);
    }
    return [...descendants];
  }

  return {
    create(input: { id: string; name: string; description?: string | null }): Taxonomy {
      const taxonomy = createTaxonomy(input);
      repository.createTaxonomy(taxonomy);
      return taxonomy;
    },

    get(id: string): Taxonomy {
      return requireTaxonomy(id);
    },

    list(): Taxonomy[] {
      return repository.listTaxonomies();
    },

    createNode(input: {
      id: string; taxonomyId: string; parentId?: string | null; name: string;
      description?: string | null; position?: number;
    }): TaxonomyNode {
      requireTaxonomy(input.taxonomyId);
      if (input.parentId) {
        const parent = requireNode(input.parentId);
        if (parent.taxonomyId !== input.taxonomyId) {
          throw new TopicDomainError("Parent node must belong to the same taxonomy");
        }
      }
      const node = createTaxonomyNode(input);
      repository.createNode(node);
      return node;
    },

    listNodes(taxonomyId: string): TaxonomyNode[] {
      requireTaxonomy(taxonomyId);
      return repository.listNodes(taxonomyId);
    },

    moveNode(id: string, parentId: string | null): TaxonomyNode {
      const node = requireNode(id);
      const parent = parentId ? requireNode(parentId) : null;
      const moved = moveTaxonomyNode(node, {
        parentId,
        parentTaxonomyId: parent?.taxonomyId ?? null,
        descendantIds: descendantsOf(node.id, node.taxonomyId),
      });
      repository.updateNode(moved);
      return moved;
    },

    assignTopic(nodeId: string, topicId: string): void {
      requireNode(nodeId);
      repository.assignTopic(nodeId, topicId);
    },

    unassignTopic(nodeId: string, topicId: string): void {
      requireNode(nodeId);
      repository.unassignTopic(nodeId, topicId);
    },

    listAssignedTopicIds(nodeId: string): string[] {
      requireNode(nodeId);
      return repository.listAssignedTopicIds(nodeId);
    },
  };
}
