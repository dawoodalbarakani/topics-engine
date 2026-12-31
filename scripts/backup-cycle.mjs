import { appendFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

const backupDirectory = resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
mkdirSync(backupDirectory, { recursive: true });
const logPath = join(backupDirectory, "operations.jsonl");
const startedAt = Date.now();
const steps = [
  ["backup", ["db:backup"]],
  ["prune", ["db:backup:prune"]],
  ["restore-test", ["db:backup:test-restore"]],
];
let failure = null;

for (const [kind, args] of steps) {
  const result = spawnSync("pnpm", args, { stdio: "inherit", env: process.env });
  const success = result.status === 0;
  appendFileSync(logPath, JSON.stringify({
    kind, status: success ? "success" : "failure", at: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    message: success ? `Scheduled ${kind} completed` : `Scheduled ${kind} failed`,
  }) + "\n", { mode: 0o600 });
  if (!success) { failure = kind; break; }
}

const webhook = process.env.SQLITE_BACKUP_ALERT_WEBHOOK;
if (failure && webhook) {
  if (new URL(webhook).protocol !== "https:") throw new Error("SQLITE_BACKUP_ALERT_WEBHOOK must use HTTPS");
  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Topics Engine SQLite backup pipeline failed",
        project: "topics-engine",
        failedStep: failure,
        at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) process.stderr.write(`Alert webhook returned HTTP ${response.status}\n`);
  } catch {
    process.stderr.write("Could not deliver backup failure webhook notification\n");
  }
}

if (failure) process.exitCode = 1;
else process.stdout.write("Backup, retention and isolated restore drill completed.\n");
