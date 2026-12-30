export type TopicStatus = "draft" | "active" | "archived";

export interface TopicName {
  language: string;
  value: string;
  preferred: boolean;
}

export interface TopicAlias {
  language: string;
  value: string;
  kind: "synonym" | "abbreviation" | "transliteration" | "historical" | "other";
}

export interface Topic {
  id: string;
  status: TopicStatus;
  names: TopicName[];
  aliases: TopicAlias[];
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}

export interface CreateTopicInput {
  id: string;
  name: string;
  language: string;
  description?: string | null;
  now?: Date;
}

export class TopicDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TopicDomainError";
  }
}

function requiredText(value: string, field: string): string {
  const normalized = value.trim().replace(/\s+/gu, " ");
  if (!normalized) throw new TopicDomainError(`${field} is required`);
  return normalized;
}

function normalizeLanguage(language: string): string {
  const value = requiredText(language, "Language");
  if (!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u.test(value)) {
    throw new TopicDomainError("Language must be a valid language tag");
  }
  return value.toLowerCase();
}

function copyDate(date: Date): Date {
  const copy = new Date(date.getTime());
  if (Number.isNaN(copy.getTime())) throw new TopicDomainError("Date is invalid");
  return copy;
}

export function createTopic(input: CreateTopicInput): Topic {
  const id = requiredText(input.id, "Topic ID");
  const name = requiredText(input.name, "Topic name");
  const language = normalizeLanguage(input.language);
  const now = input.now ? copyDate(input.now) : new Date();

  if (input.description != null && typeof input.description !== "string") {
    throw new TopicDomainError("Description must be a string");
  }

  return {
    id,
    status: "draft",
    names: [{ language, value: name, preferred: true }],
    aliases: [],
    description: input.description?.trim() || null,
    createdAt: now,
    updatedAt: new Date(now.getTime()),
    archivedAt: null,
  };
}

export function addTopicName(
  topic: Topic,
  input: { language: string; value: string; preferred?: boolean },
  now = new Date(),
): Topic {
  assertEditable(topic);
  const language = normalizeLanguage(input.language);
  const value = requiredText(input.value, "Topic name");
  const names = topic.names.filter(
    (name) => !(name.language === language && name.preferred && input.preferred),
  );
  const duplicate = names.some(
    (name) => name.language === language && name.value.toLocaleLowerCase() === value.toLocaleLowerCase(),
  );
  if (duplicate) throw new TopicDomainError("Topic name already exists for this language");

  return {
    ...topic,
    names: [...names, { language, value, preferred: input.preferred ?? false }],
    updatedAt: copyDate(now),
  };
}

export function addTopicAlias(topic: Topic, input: TopicAlias, now = new Date()): Topic {
  assertEditable(topic);
  const language = normalizeLanguage(input.language);
  const value = requiredText(input.value, "Alias");
  const duplicate = topic.aliases.some(
    (alias) => alias.language === language && alias.value.toLocaleLowerCase() === value.toLocaleLowerCase(),
  );
  if (duplicate) throw new TopicDomainError("Topic alias already exists for this language");

  return {
    ...topic,
    aliases: [...topic.aliases, { ...input, language, value }],
    updatedAt: copyDate(now),
  };
}

export function updateTopicDescription(topic: Topic, description: string | null, now = new Date()): Topic {
  assertEditable(topic);
  if (description !== null && typeof description !== "string") {
    throw new TopicDomainError("Description must be a string or null");
  }
  return {
    ...topic,
    description: description?.trim() || null,
    updatedAt: copyDate(now),
  };
}

export function activateTopic(topic: Topic, now = new Date()): Topic {
  if (topic.status !== "draft") throw new TopicDomainError("Only draft topics can be activated");
  if (topic.names.length === 0) throw new TopicDomainError("A topic must have at least one name");
  return { ...topic, status: "active", updatedAt: copyDate(now) };
}

export function archiveTopic(topic: Topic, now = new Date()): Topic {
  if (topic.status !== "active") throw new TopicDomainError("Only active topics can be archived");
  const archivedAt = copyDate(now);
  return { ...topic, status: "archived", archivedAt, updatedAt: new Date(archivedAt.getTime()) };
}

function assertEditable(topic: Topic): void {
  if (topic.status === "archived") throw new TopicDomainError("Archived topics are immutable");
}
