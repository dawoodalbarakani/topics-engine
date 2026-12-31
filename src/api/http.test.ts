import { afterEach, describe, expect, it, vi } from "vitest";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "./http";
import { TopicNotFoundError } from "../application/topic-service";
import { TaxonomyNodeNotFoundError, TaxonomyNotFoundError } from "../application/taxonomy-service";
import { TaxonomyDomainError } from "../domain/taxonomy";
import { TopicDomainError } from "../domain/topic";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mutation authorization", () => {
  it("allows mutations without a configured token", () => {
    vi.stubEnv("TOPICS_API_TOKEN", "");
    expect(isMutationAuthorized(new Request("https://topics.test/api/topics", { method: "POST" }))).toBe(true);
  });

  it("does not require or inspect bearer credentials", () => {
    vi.stubEnv("TOPICS_API_TOKEN", "old-secret");
    const withoutCredentials = new Request("https://topics.test/api/topics", { method: "POST" });
    const withIncorrectCredentials = new Request("https://topics.test/api/topics", {
      method: "POST",
      headers: { authorization: "Bearer wrong-token" },
    });
    expect(isMutationAuthorized(withoutCredentials)).toBe(true);
    expect(isMutationAuthorized(withIncorrectCredentials)).toBe(true);
  });
});

describe("HTTP error mapping", () => {
  it("maps missing topics and taxonomy resources to 404", () => {
    expect(jsonError(new TopicNotFoundError("missing")).status).toBe(404);
    expect(jsonError(new TaxonomyNotFoundError("missing")).status).toBe(404);
    expect(jsonError(new TaxonomyNodeNotFoundError("missing")).status).toBe(404);
  });

  it("maps domain validation errors and malformed JSON to 400", async () => {
    expect(jsonError(new TopicDomainError("Invalid topic")).status).toBe(400);
    expect(jsonError(new TaxonomyDomainError("Invalid taxonomy")).status).toBe(400);
    const malformed = jsonError(new SyntaxError("Unexpected token"));
    expect(malformed.status).toBe(400);
    await expect(malformed.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR", message: "Request body must contain valid JSON" },
    });
  });

  it("does not expose internal server error details", async () => {
    const response = jsonError(new Error("private database connection details"));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" },
    });
  });
});
