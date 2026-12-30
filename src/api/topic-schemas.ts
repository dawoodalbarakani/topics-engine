import { z } from "zod";

export const createTopicSchema = z.object({
  id: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(500),
  language: z.string().trim().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u),
  description: z.string().max(5000).nullable().optional(),
});

export const updateTopicSchema = z.object({
  description: z.string().max(5000).nullable(),
}).strict();

export const listTopicsSchema = z.object({
  status: z.enum(["draft", "active", "archived"]).optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
