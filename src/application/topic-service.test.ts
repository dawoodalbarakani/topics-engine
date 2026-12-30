import { describe, expect, it } from "vitest";
import { createTopic } from "../domain/topic";
import type { Topic } from "../domain/topic";
import type { TopicRepository, TopicListOptions } from "../db/topic-repository";
import { createTopicService, TopicNotFoundError } from "./topic-service";

function createMemoryRepository(): TopicRepository {
  const records = new Map<string, Topic>();
  return {
    create(topic) {
      if (records.has(topic.id)) throw new Error("Topic ID already exists");
      records.set(topic.id, topic);
    },
    update(topic) {
      if (!records.has(topic.id)) throw new Error("Topic not found");
      records.set(topic.id, topic);
    },
    findById(id) {
      return records.get(id) ?? null;
    },
    list(options: TopicListOptions) {
      const filtered = [...records.values()]
        .filter((topic) => !options.status || topic.status === options.status)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      return {
        items: filtered.slice(options.offset, options.offset + options.limit),
        total: filtered.length,
      };
    },
  };
}

describe("Topic application service", () => {
  it("creates and retrieves a topic while preserving its caller-supplied ID", () => {
    const service = createTopicService(createMemoryRepository());
    const created = service.create({ id: "external-123", name: "Climate", language: "en" });
    expect(service.get("external-123")).toMatchObject({ id: created.id, status: "draft" });
  });

  it("returns paginated and status-filtered results", () => {
    const service = createTopicService(createMemoryRepository());
    service.create({ id: "draft-1", name: "Draft", language: "en" });
    service.create({ id: "draft-2", name: "Draft two", language: "en" });
    const result = service.list({ status: "draft", page: 2, pageSize: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.pagination).toMatchObject({ page: 2, pageSize: 1, totalItems: 2, totalPages: 2 });
  });

  it("updates description and activates a topic", () => {
    const service = createTopicService(createMemoryRepository());
    service.create({ id: "t-1", name: "Climate", language: "en" });
    expect(service.updateDescription("t-1", "A description").description).toBe("A description");
    expect(service.activate("t-1").status).toBe("active");
  });

  it("archives active topics and rejects unknown IDs", () => {
    const service = createTopicService(createMemoryRepository());
    service.create({ id: "t-1", name: "Climate", language: "en" });
    service.activate("t-1");
    expect(service.archive("t-1").status).toBe("archived");
    expect(() => service.get("missing")).toThrowError(TopicNotFoundError);
  });
});
