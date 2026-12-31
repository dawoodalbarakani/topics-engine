import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runMigrations } from "./migrate.mjs";
import { verifyDatabaseBackup } from "./backup";

describe("SQLite backup verification", () => {
  it("accepts a valid migrated SQLite snapshot", async () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-verify-test-"));
    try {
      const path = join(directory, "backup.sqlite");
      runMigrations(path);
      const result = await verifyDatabaseBackup(await import("node:fs").then(({ readFileSync }) => readFileSync(path)));
      expect(result.valid).toBe(true);
      expect(result.integrity).toBe("ok");
      expect(result.migrations.pending).toBe(0);
      expect(result.migrations.applied).toBeGreaterThan(0);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("rejects non-SQLite bytes without exposing internal errors", async () => {
    const result = await verifyDatabaseBackup(Buffer.from("not a sqlite database"));
    expect(result.valid).toBe(false);
    expect(result.integrity).toBe("failed");
    expect(result.message).toBe("ملف SQLite غير صالح أو تالف.");
  });
});
