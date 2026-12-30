import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/sqlite.ts",
  out: "./drizzle/generated",
  dialect: "sqlite",
  dbCredentials: { url: process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db" },
});
