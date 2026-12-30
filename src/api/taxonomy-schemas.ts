import { z } from "zod";

export const createTaxonomySchema = z.object({
  id: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
}).strict();

export const createTaxonomyNodeSchema = z.object({
  id: z.string().trim().min(1).max(200),
  parentId: z.string().trim().min(1).max(200).nullable().optional(),
  name: z.string().trim().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
  position: z.number().int().min(0).max(2_147_483_647).optional(),
}).strict();

export const moveTaxonomyNodeSchema = z.object({
  parentId: z.string().trim().min(1).max(200).nullable(),
}).strict();

export const assignTopicSchema = z.object({
  topicId: z.string().trim().min(1).max(200),
}).strict();
