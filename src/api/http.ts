import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  TaxonomyNodeNotFoundError,
  TaxonomyNotFoundError,
} from "../application/taxonomy-service";
import { TopicNotFoundError } from "../application/topic-service";
import { OntologyConceptNotFoundError, OntologyNotFoundError, OntologyRelationTypeNotFoundError } from "../application/ontology-service";
import { GovernanceNotFoundError, GovernanceValidationError } from "../application/ontology-governance-service";
import { TaxonomyDomainError } from "../domain/taxonomy";
import { OntologyDomainError } from "../domain/ontology";
import { QuranAyahNotFoundError, QuranSequenceQueryError } from "../application/quran-service";
import { TopicDomainError } from "../domain/topic";

export function jsonError(error: unknown) {
  if (error instanceof TopicNotFoundError || error instanceof TaxonomyNotFoundError || error instanceof TaxonomyNodeNotFoundError || error instanceof OntologyNotFoundError || error instanceof OntologyConceptNotFoundError || error instanceof OntologyRelationTypeNotFoundError || error instanceof GovernanceNotFoundError || error instanceof QuranAyahNotFoundError) {
    return NextResponse.json({ error: { code: "RESOURCE_NOT_FOUND", message: error.message } }, { status: 404 });
  }
  if (error instanceof TopicDomainError || error instanceof TaxonomyDomainError || error instanceof OntologyDomainError || error instanceof GovernanceValidationError || error instanceof ZodError || error instanceof SyntaxError || error instanceof QuranSequenceQueryError) {
    return NextResponse.json({
      error: {
        code: "VALIDATION_ERROR",
        message: error instanceof SyntaxError ? "Request body must contain valid JSON" : error.message,
        details: error instanceof ZodError ? error.flatten() : undefined,
      },
    }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "Unexpected server error";
  if (/unique|constraint|already exists/i.test(message)) {
    return NextResponse.json({ error: { code: "RESOURCE_CONFLICT", message: "A resource with this identity already exists" } }, { status: 409 });
  }
  return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } }, { status: 500 });
}

export function isMutationAuthorized(request: Request): boolean {
  const expected = process.env.TOPICS_API_TOKEN;
  if (!expected) return false;
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

export function unauthorizedResponse() {
  if (!process.env.TOPICS_API_TOKEN) {
    return NextResponse.json({ error: { code: "API_NOT_CONFIGURED", message: "TOPICS_API_TOKEN is not configured" } }, { status: 503 });
  }
  return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "A valid bearer token is required" } }, { status: 401 });
}
