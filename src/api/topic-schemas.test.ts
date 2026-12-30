import { describe, expect, it } from "vitest";
import { createTopicSchema, listTopicsSchema, updateTopicSchema } from "./topic-schemas";

describe("topic API schemas", () => {
  it("accepts stable IDs and multilingual topic names", () => {
    expect(createTopicSchema.safeParse({
      id: "external-topic-001",
      name: "تغير المناخ",
      language: "ar",
      description: null,
    }).success).toBe(true);
  });

  it("rejects blank IDs, invalid language tags, and oversized fields", () => {
    expect(createTopicSchema.safeParse({ id: " ", name: "Name", language: "en" }).success).toBe(false);
    expect(createTopicSchema.safeParse({ id: "id", name: "Name", language: "english" }).success).toBe(false);
    expect(createTopicSchema.safeParse({ id: "id", name: "x".repeat(501), language: "en" }).success).toBe(false);
  });

  it("applies safe defaults and bounds pagination", () => {
    expect(listTopicsSchema.parse({})).toMatchObject({ page: 1, pageSize: 20 });
    expect(listTopicsSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(listTopicsSchema.safeParse({ pageSize: 101 }).success).toBe(false);
  });

  it("requires a description field for PATCH and rejects unknown fields", () => {
    expect(updateTopicSchema.safeParse({ description: null }).success).toBe(true);
    expect(updateTopicSchema.safeParse({}).success).toBe(false);
    expect(updateTopicSchema.safeParse({ description: null, status: "active" }).success).toBe(false);
  });
});
