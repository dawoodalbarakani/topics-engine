import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { pruneDatabaseBackups } from "./backup-retention";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function addBackup(directory: string, name: string, createdAt: string) {
  const filename = `topics-engine-${name}.sqlite`;
  const bytes = Buffer.from(`sqlite-backup-${name}`);
  writeFileSync(join(directory, filename), bytes);
  writeFileSync(join(directory, `${filename}.json`), JSON.stringify({
    filename, createdAt, sizeBytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"), verified: true,
  }));
  return filename;
}

describe("backup retention", () => {
  it("keeps backups within age and count limits and removes old files with manifests", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-retention-"));
    roots.push(root);
    const now = new Date("2026-12-31T00:00:00.000Z");
    mkdirSync(root, { recursive: true });
    const newest = addBackup(root, "newest", "2026-12-30T00:00:00.000Z");
    const second = addBackup(root, "second", "2026-12-29T00:00:00.000Z");
    addBackup(root, "old", "2026-10-01T00:00:00.000Z");

    const result = pruneDatabaseBackups({ directory: root, now, retentionDays: 30, maxBackups: 2 });
    expect(result.retained).toEqual([newest, second]);
    expect(result.deleted).toHaveLength(1);
    expect(result.deleted[0]).toContain("old");
  });

  it("never deletes the only valid backup", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-retention-one-"));
    roots.push(root);
    const only = addBackup(root, "only", "2020-01-01T00:00:00.000Z");
    const result = pruneDatabaseBackups({ directory: root, now: new Date("2026-12-31T00:00:00.000Z"), retentionDays: 1, maxBackups: 1 });
    expect(result.retained).toEqual([only]);
    expect(result.deleted).toEqual([]);
  });

  it("does not treat a modified backup as valid history", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-retention-hash-"));
    roots.push(root);
    const name = addBackup(root, "tampered", "2026-12-30T00:00:00.000Z");
    writeFileSync(join(root, name), "tampered");
    const result = pruneDatabaseBackups({ directory: root, now: new Date("2026-12-31T00:00:00.000Z"), retentionDays: 30, maxBackups: 5 });
    expect(result.retained).toEqual([]);
    expect(result.deleted).toEqual([]);
  });
});
