export class TaxonomyDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TaxonomyDomainError";
  }
}

export type TaxonomyStatus = "draft" | "active" | "archived";

export interface Taxonomy {
  id: string;
  name: string;
  description: string | null;
  status: TaxonomyStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaxonomyNode {
  id: string;
  taxonomyId: string;
  parentId: string | null;
  name: string;
  description: string | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

function requiredText(value: string, field: string): string {
  const normalized = value.trim().replace(/\s+/gu, " ");
  if (!normalized) throw new TaxonomyDomainError(`${field} is required`);
  return normalized;
}

function validDate(value: Date): Date {
  const result = new Date(value.getTime());
  if (Number.isNaN(result.getTime())) throw new TaxonomyDomainError("Date is invalid");
  return result;
}

export function createTaxonomy(input: {
  id: string;
  name: string;
  description?: string | null;
  now?: Date;
}): Taxonomy {
  const now = validDate(input.now ?? new Date());
  return {
    id: requiredText(input.id, "Taxonomy ID"),
    name: requiredText(input.name, "Taxonomy name"),
    description: input.description?.trim() || null,
    status: "draft",
    createdAt: now,
    updatedAt: new Date(now.getTime()),
  };
}

export function createTaxonomyNode(input: {
  id: string;
  taxonomyId: string;
  parentId?: string | null;
  name: string;
  description?: string | null;
  position?: number;
  now?: Date;
}): TaxonomyNode {
  const id = requiredText(input.id, "Taxonomy node ID");
  const taxonomyId = requiredText(input.taxonomyId, "Taxonomy ID");
  const parentId = input.parentId ? requiredText(input.parentId, "Parent node ID") : null;
  if (parentId === id) throw new TaxonomyDomainError("A taxonomy node cannot be its own parent");
  const position = input.position ?? 0;
  if (!Number.isSafeInteger(position) || position < 0) {
    throw new TaxonomyDomainError("Node position must be a non-negative integer");
  }
  const now = validDate(input.now ?? new Date());
  return {
    id,
    taxonomyId,
    parentId,
    name: requiredText(input.name, "Taxonomy node name"),
    description: input.description?.trim() || null,
    position,
    createdAt: now,
    updatedAt: new Date(now.getTime()),
  };
}

export function moveTaxonomyNode(
  node: TaxonomyNode,
  input: {
    parentId: string | null;
    parentTaxonomyId: string | null;
    descendantIds: readonly string[];
  },
  now = new Date(),
): TaxonomyNode {
  if (input.parentId !== null && input.parentTaxonomyId !== node.taxonomyId) {
    throw new TaxonomyDomainError("Parent node must belong to the same taxonomy");
  }
  if (input.parentId === node.id) throw new TaxonomyDomainError("A taxonomy node cannot be its own parent");
  if (input.parentId !== null && input.descendantIds.includes(input.parentId)) {
    throw new TaxonomyDomainError("Moving this node would create a taxonomy cycle");
  }
  return { ...node, parentId: input.parentId, updatedAt: validDate(now) };
}
