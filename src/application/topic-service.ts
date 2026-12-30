import {
  activateTopic,
  archiveTopic,
  createTopic,
  updateTopicDescription,
  type CreateTopicInput,
  type Topic,
  type TopicStatus,
} from "../domain/topic";
import type { TopicRepository } from "../db/topic-repository";

export class TopicNotFoundError extends Error {
  constructor(id: string) {
    super(`Topic "${id}" was not found`);
    this.name = "TopicNotFoundError";
  }
}

export interface ListTopicsInput {
  status?: TopicStatus;
  page: number;
  pageSize: number;
}

export function createTopicService(repository: TopicRepository) {
  function requireTopic(id: string): Topic {
    const topic = repository.findById(id);
    if (!topic) throw new TopicNotFoundError(id);
    return topic;
  }

  return {
    create(input: CreateTopicInput): Topic {
      const topic = createTopic(input);
      repository.create(topic);
      return topic;
    },

    get(id: string): Topic {
      return requireTopic(id);
    },

    list(input: ListTopicsInput) {
      const result = repository.list({
        status: input.status,
        limit: input.pageSize,
        offset: (input.page - 1) * input.pageSize,
      });
      return {
        items: result.items,
        pagination: {
          page: input.page,
          pageSize: input.pageSize,
          totalItems: result.total,
          totalPages: Math.ceil(result.total / input.pageSize),
        },
      };
    },

    updateDescription(id: string, description: string | null): Topic {
      const updated = updateTopicDescription(requireTopic(id), description);
      repository.update(updated);
      return updated;
    },

    activate(id: string): Topic {
      const updated = activateTopic(requireTopic(id));
      repository.update(updated);
      return updated;
    },

    archive(id: string): Topic {
      const updated = archiveTopic(requireTopic(id));
      repository.update(updated);
      return updated;
    },
  };
}
