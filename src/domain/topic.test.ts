import { describe, expect, it } from "vitest";
import {
  activateTopic,
  addTopicAlias,
  addTopicName,
  archiveTopic,
  createTopic,
  TopicDomainError,
  updateTopicDescription,
} from "./topic";

const fixedDate = new Date("2026-12-30T00:00:00.000Z");

describe("createTopic", () => {
  it("creates a draft topic with a stable supplied ID and normalized preferred name", () => {
    const topic = createTopic({ id: "topic-001", name: "  Climate   Change ", language: "en", now: fixedDate });
    expect(topic.id).toBe("topic-001");
    expect(topic.status).toBe("draft");
    expect(topic.names).toEqual([{ language: "en", value: "Climate Change", preferred: true }]);
    expect(topic.createdAt).toEqual(fixedDate);
    expect(topic.createdAt).not.toBe(topic.updatedAt);
  });

  it("rejects a blank topic ID", () => {
    expect(() => createTopic({ id: "  ", name: "Climate", language: "en" }))
      .toThrowError(new TopicDomainError("Topic ID is required"));
  });

  it("rejects an invalid language tag", () => {
    expect(() => createTopic({ id: "t-1", name: "Climate", language: "english" }))
      .toThrowError("Language must be a valid language tag");
  });
});

describe("topic names and aliases", () => {
  it("adds a secondary language name without changing the topic identity", () => {
    const topic = createTopic({ id: "t-1", name: "Climate", language: "en", now: fixedDate });
    const updated = addTopicName(topic, { language: "ar", value: "تغير المناخ" }, fixedDate);
    expect(updated.id).toBe(topic.id);
    expect(updated.names).toHaveLength(2);
    expect(updated.names[1]).toMatchObject({ language: "ar", preferred: false });
  });

  it("prevents duplicate names in the same language", () => {
    const topic = createTopic({ id: "t-1", name: "Climate", language: "en", now: fixedDate });
    expect(() => addTopicName(topic, { language: "en", value: " climate " }, fixedDate))
      .toThrowError("Topic name already exists for this language");
  });

  it("allows replacing the preferred name in a language", () => {
    const topic = createTopic({ id: "t-1", name: "Climate", language: "en", now: fixedDate });
    const updated = addTopicName(topic, { language: "en", value: "Climate science", preferred: true }, fixedDate);
    expect(updated.names).toEqual([{ language: "en", value: "Climate science", preferred: true }]);
  });

  it("adds a typed alias", () => {
    const topic = createTopic({ id: "t-1", name: "Climate", language: "en", now: fixedDate });
    const updated = addTopicAlias(topic, { language: "en", value: "Global warming", kind: "synonym" }, fixedDate);
    expect(updated.aliases[0]).toMatchObject({ value: "Global warming", kind: "synonym" });
  });

  it("rejects edits to archived topics", () => {
    const active = activateTopic(createTopic({ id: "t-1", name: "Climate", language: "en" }));
    const archived = archiveTopic(active);
    expect(() => addTopicName(archived, { language: "ar", value: "المناخ" }))
      .toThrowError("Archived topics are immutable");
  });

  it("updates a description without changing topic identity", () => {
    const topic = createTopic({ id: "t-1", name: "Climate", language: "en" });
    const updated = updateTopicDescription(topic, "  A topic description  ", fixedDate);
    expect(updated.id).toBe(topic.id);
    expect(updated.description).toBe("A topic description");
    expect(updated.updatedAt).toEqual(fixedDate);
  });
});

describe("topic lifecycle", () => {
  it("activates a draft topic", () => {
    const draft = createTopic({ id: "t-1", name: "Climate", language: "en", now: fixedDate });
    expect(activateTopic(draft, fixedDate)).toMatchObject({ status: "active", archivedAt: null });
  });

  it("archives an active topic and records the archive timestamp", () => {
    const active = activateTopic(createTopic({ id: "t-1", name: "Climate", language: "en" }));
    const archived = archiveTopic(active, fixedDate);
    expect(archived.status).toBe("archived");
    expect(archived.archivedAt).toEqual(fixedDate);
  });

  it("does not allow direct activation of an archived topic", () => {
    const archived = archiveTopic(activateTopic(createTopic({ id: "t-1", name: "Climate", language: "en" })));
    expect(() => activateTopic(archived)).toThrowError("Only draft topics can be activated");
  });
});
