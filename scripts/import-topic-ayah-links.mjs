import Database from "better-sqlite3";
import { resolve } from "node:path";

const sourcePath = process.argv[2];
const targetPath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db";

if (!sourcePath) {
  process.stderr.write("Usage: node scripts/import-topic-ayah-links.mjs <legacy-topics.db>\n");
  process.exit(2);
}

const source = new Database(resolve(sourcePath), { readonly: true, fileMustExist: true });
const target = new Database(targetPath);
source.pragma("query_only = ON");
target.pragma("foreign_keys = ON");

try {
  const sourceColumns = new Set(source.pragma("table_info(topics)").map((column) => column.name));
  for (const required of ["topic_id", "ayahs"]) {
    if (!sourceColumns.has(required)) {
      throw new Error(`Legacy topics table is missing required column: ${required}`);
    }
  }

  const topics = source.prepare("SELECT topic_id, ayahs FROM topics").all();
  const topicExists = target.prepare("SELECT 1 AS found FROM topics WHERE id = ?");
  const ayahExists = target.prepare(
    "SELECT 1 AS found FROM quran_ayahs WHERE surah_number = ? AND ayah_number = ?",
  );
  const insertLink = target.prepare(`
    INSERT OR IGNORE INTO topic_ayahs (topic_id, surah_number, ayah_number, source_reference)
    VALUES (?, ?, ?, ?)
  `);

  const importLinks = target.transaction(() => {
    let imported = 0;
    let missingTopics = 0;
    let missingAyahs = 0;
    let invalidReferences = 0;
    let skippedEmpty = 0;

    for (const topic of topics) {
      const topicId = String(topic.topic_id ?? "").trim();
      if (!topicId || !topicExists.get(topicId)) {
        missingTopics += 1;
        continue;
      }
      if (typeof topic.ayahs !== "string" || !topic.ayahs.trim()) {
        skippedEmpty += 1;
        continue;
      }
      const references = [...topic.ayahs.matchAll(/(\d{1,3})\s*:\s*(\d{1,3})/gu)];
      if (references.length === 0) { invalidReferences += 1; continue; }
      for (const match of references) {
        const reference = match[0].trim();
        const surah = Number(match[1]);
        const ayah = Number(match[2]);
        if (!ayahExists.get(surah, ayah)) { missingAyahs += 1; continue; }
        const result = insertLink.run(topicId, surah, ayah, reference);
        imported += Number(result.changes);
      }
    }
    return { sourceTopics: topics.length, importedLinks: imported, missingTopics, missingAyahs, invalidReferences, skippedEmpty };
  });

  const result = importLinks();
  process.stdout.write(`Topic-ayah link import: ${JSON.stringify(result)}\n`);
  if (result.missingTopics || result.missingAyahs || result.invalidReferences) {
    process.stderr.write("Some legacy references were not linked; review the counts before treating the import as complete.\n");
  }
} catch (error) {
  process.stderr.write(`Topic-ayah link import failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  source.close();
  target.close();
}
