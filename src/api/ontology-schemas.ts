import { z } from "zod";

const identifier = z.string().trim().min(1).max(200);

export const createOntologySchema = z.object({
  id: identifier,
  name: z.string().trim().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
}).strict();

export const createOntologyConceptSchema = z.object({
  id: identifier,
  topicId: identifier.nullable().optional(),
  preferredLabel: z.string().trim().min(1).max(500),
  definition: z.string().max(10000).nullable().optional(),
}).strict();

export const createOntologyRelationTypeSchema = z.object({
  id: identifier,
  code: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
  symmetric: z.boolean().optional(),
  transitive: z.boolean().optional(),
  allowSelfRelation: z.boolean().optional(),
  inverseRelationTypeId: identifier.nullable().optional(),
}).strict();

export const createOntologyRelationSchema = z.object({
  id: identifier,
  relationTypeId: identifier,
  subjectConceptId: identifier,
  objectConceptId: identifier,
  confidence: z.number().min(0).max(1).nullable().optional(),
  provenance: z.string().max(5000).nullable().optional(),
}).strict();

export const createOntologyEvidenceSchema = z.object({
  id: identifier.optional(),
  kind: z.enum(["document", "url", "quran_ayah", "citation", "manual_note", "import"]),
  title: z.string().trim().min(1).max(500),
  uri: z.string().max(4000).nullable().optional(),
  locator: z.string().max(1000).nullable().optional(),
  excerpt: z.string().max(20000).nullable().optional(),
  notes: z.string().max(10000).nullable().optional(),
}).strict();

export const attachOntologyEvidenceSchema = z.object({
  evidenceId: identifier,
}).strict();

export const reviewOntologyRelationSchema = z.object({
  status: z.enum(["proposed", "approved", "rejected", "deprecated"]),
}).strict();
