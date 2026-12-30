import { createTopicService } from "../application/topic-service";
import { createSqliteDatabase } from "./client";
import { createSqliteTopicRepository } from "./topic-repository";

const runtime = globalThis as typeof globalThis & {
  topicsService?: ReturnType<typeof createTopicService>;
};

export function getTopicService() {
  if (process.env.DATABASE_PROVIDER === "postgres") {
    throw new Error("PostgreSQL repository adapter is not yet available; use SQLite until that adapter is installed.");
  }
  if (!runtime.topicsService) {
    const database = createSqliteDatabase();
    runtime.topicsService = createTopicService(createSqliteTopicRepository(database));
  }
  return runtime.topicsService;
}
