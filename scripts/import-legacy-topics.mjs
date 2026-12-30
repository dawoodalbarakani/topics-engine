import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const sourcePath = process.argv[2];
const targetPath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db";
if (!sourcePath) {
  process.stderr.write("Usage: node scripts/import-legacy-topics.mjs <topics.db>\n");
  process.exit(2);
}

const source = new Database(resolve(sourcePath), { readonly: true, fileMustExist: true });
const target = new Database(targetPath);
source.pragma("query_only = ON");
target.pragma("foreign_keys = ON");

function languageForColumn(column) {
  if (/(^|[_-])(ar|arabic)([_-]|$)/iu.test(column)) return "ar";
  if (/(^|[_-])(en|english)([_-]|$)/iu.test(column)) return "en";
  return "und";
}

function extractNames(row, columns, topicId) {
  const names = [];
  const nameColumns = columns.filter((column) =>
    /(name|title|label)/iu.test(column) && !/(parent|child|related)/iu.test(column),
  ).sort((a, b) => {
    const priority = (column) => languageForColumn(column) === "ar" ? 0 :
      languageForColumn(column) === "en" ? 1 : 2;
    return priority(a) - priority(b);
  });
  for (const column of nameColumns) {
    const raw = row[column];
    if (typeof raw !== "string" || !raw.trim()) continue;
    if (column.toLowerCase() === "names" || raw.trim().startsWith("[") || raw.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string" && item.trim()) names.push({ language: "und", value: item.trim() });
            else if (item && typeof item === "object" && typeof item.value === "string" && item.value.trim()) {
              names.push({ language: String(item.language ?? "und"), value: item.value.trim() });
            }
          }
          continue;
        }
        if (parsed && typeof parsed === "object") {
          for (const [language, value] of Object.entries(parsed)) {
            if (typeof value === "string" && value.trim()) names.push({ language, value: value.trim() });
          }
          continue;
        }
      } catch { /* preserve the original value as a plain label below */ }
    }
    names.push({ language: languageForColumn(column), value: raw.trim() });
  }
  const unique = [];
  const seen = new Set();
  for (const name of names) {
    const key = `${name.language.toLowerCase()}:${name.value.toLocaleLowerCase()}`;
    if (!seen.has(key)) { seen.add(key); unique.push(name); }
  }
  if (unique.length === 0) unique.push({ language: "und", value: topicId });
  return unique;
}

try {
  const columns = source.pragma("table_info(topics)").map((column) => column.name);
  if (!columns.includes("topic_id") || !columns.includes("ayahs")) {
    throw new Error("Legacy topics table must contain topic_id and ayahs columns");
  }
  const descriptionColumn = columns.find((column) => /description|definition|summary/iu.test(column));
  const relatedColumn = columns.find((column) => /related_topics/iu.test(column));
  const parentColumns = columns.filter((column) => /parent/iu.test(column));
  const rows = source.prepare("SELECT * FROM topics").all();
  const insertTopic = target.prepare(`INSERT OR IGNORE INTO topics
    (id, status, description, created_at, updated_at, archived_at)
    VALUES (?, 'active', ?, ?, ?, NULL)
  `);
  const nameExists = target.prepare("SELECT 1 AS found FROM topic_names WHERE topic_id = ? AND language = ? AND value = ?");
  const insertName = target.prepare(`INSERT OR IGNORE INTO topic_names
    (id, topic_id, language, value, preferred, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertLegacy = target.prepare(`INSERT INTO legacy_topic_records
    (topic_id, source_table, source_row_json, source_ayah_references, source_related_topics, imported_at)
    VALUES (?, 'topics', ?, ?, ?, ?)
    ON CONFLICT(topic_id) DO UPDATE SET
      source_row_json=excluded.source_row_json,
      source_ayah_references=excluded.source_ayah_references,
      source_related_topics=excluded.source_related_topics,
      imported_at=excluded.imported_at
  `);

  const importRows = target.transaction(() => {
    let topicsImported = 0;
    let namesImported = 0;
    let sourceRowsPreserved = 0;
    const now = Date.now();
    const importedAt = new Date(now).toISOString();

    for (const row of rows) {
      const topicId = String(row.topic_id ?? "").trim();
      if (!topicId) continue;
      const description = descriptionColumn && typeof row[descriptionColumn] === "string"
        ? row[descriptionColumn].trim() || null : null;
      const created = insertTopic.run(topicId, description, now, now);
      topicsImported += Number(created.changes);

      const names = extractNames(row, columns, topicId);
      const preferredLanguages = new Set();
      names.forEach((name) => {
        if (nameExists.get(topicId, name.language, name.value)) {
          preferredLanguages.add(name.language);
          return;
        }
        const preferred = preferredLanguages.has(name.language) ? 0 : 1;
        const result = insertName.run(
          randomUUID(), topicId, name.language, name.value, preferred, now,
        );
        namesImported += Number(result.changes);
        preferredLanguages.add(name.language);
      });

      const parentValues = parentColumns.map((column) => [column, row[column]]);
      insertLegacy.run(
        topicId,
        JSON.stringify({ ...row, __parent_columns: parentValues }),
        typeof row.ayahs === "string" ? row.ayahs : null,
        relatedColumn && row[relatedColumn] != null ? String(row[relatedColumn]) : null,
        importedAt,
      );
      sourceRowsPreserved += 1;
    }
    return { sourceRows: rows.length, topicsInserted: topicsImported, namesInserted: namesImported, sourceRowsPreserved };
  });

  process.stdout.write(`Legacy topics imported: ${JSON.stringify(importRows())}\n`);
} catch (error) {
  process.stderr.write(`Legacy topic import failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  source.close();
  target.close();
}
