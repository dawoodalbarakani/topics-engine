import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const [legacyDatabase, verseJson, wordJson] = process.argv.slice(2);
if (!legacyDatabase || !verseJson || !wordJson) {
  process.stderr.write(
    "Usage: pnpm topics:quran:import -- <topics.db> <uthmani.json> <uthmani-words.json>\n",
  );
  process.exit(2);
}

const steps = [
  ["SQLite migrations", "scripts/migrate.mjs", []],
  ["Import legacy topics and preserve original rows", "scripts/import-legacy-topics.mjs", [legacyDatabase]],
  ["Import Quran ayahs, words, and repeated sequences", "scripts/import-quran-json.mjs", [verseJson, wordJson]],
  ["Link topic references to full ayah records", "scripts/import-topic-ayah-links.mjs", [legacyDatabase]],
  ["Verify imported Quran corpus and references", "scripts/verify-quran.mjs", []],
];

for (const [label, script, args] of steps) {
  process.stdout.write(`\n== ${label} ==\n`);
  const result = spawnSync(process.execPath, [resolve(script), ...args], {
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.stderr.write(`Import pipeline stopped at: ${label}\n`);
    process.exit(result.status ?? 1);
  }
}
process.stdout.write("\nTopics + Quran import completed and verified.\n");
