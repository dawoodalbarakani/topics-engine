import { createTopicService } from "../application/topic-service";
import { createSqliteDatabase } from "./client";
import { createSqliteTopicRepository } from "./topic-repository";

const runtime = globalThis as typeof globalThis & {
  topicsService?: ReturnType<typeof createTopicService>;
};

export function getTopicService() {
  if (!runtime.topicsService) {
    const database = createSqliteDatabase();
    runtime.topicsService = createTopicService(createSqliteTopicRepository(database));
  }
  return runtime.topicsService;
}
