// Exports the grammar domain from the database into dataset JSON v3.
//
// The database is the source of truth; the JSON file is a reviewable snapshot that can also seed
// a fresh environment through scripts/import-grammar.mjs.
//
// Usage:
//   node scripts/export-grammar.mjs --local                  # wrangler local D1
//   node scripts/export-grammar.mjs --remote                 # wrangler remote D1
//   node scripts/export-grammar.mjs --db-file path.sqlite    # a plain SQLite file (offline)
//   Optional: --output database/content/grammar-daily-core-v3-bilingual.json
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};

const dbFile = argValue("--db-file");
const isRemote = args.includes("--remote");
const outputPath = resolve(root, argValue("--output") || "database/content/grammar-daily-core-v3-bilingual.json");
const metadataSourcePaths = argValue("--metadata")
  ? [resolve(root, argValue("--metadata"))]
  : [resolve(root, "database/content/grammar-daily-core-v3-bilingual.json"), resolve(root, "database/content/grammar-daily-core-v2-bilingual.json")];
const databaseName = "kanotoba-db";

// ---------------------------------------------------------------------------
// Query backends
// ---------------------------------------------------------------------------
async function createQuery() {
  if (dbFile) {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(resolve(root, dbFile), { readOnly: true });
    return async (sql) => db.prepare(sql).all().map((row) => ({ ...row }));
  }

  const wranglerScript = resolve(root, "scripts/wrangler.mjs");
  return async (sql) => {
    const tempDir = await mkdtemp(join(root, ".kanotoba-export-"));
    const sqlFile = join(tempDir, "query.sql");
    try {
      await writeFile(sqlFile, `${sql.trim().replace(/;+\s*$/u, "")};\n`, "utf8");
      const relative = `./${sqlFile.slice(root.length + 1).replaceAll("\\", "/")}`;
      const wranglerArgs = [wranglerScript, "d1", "execute", databaseName, isRemote ? "--remote" : "--local", `--file=${relative}`, "--json"];
      const text = await new Promise((resolvePromise, rejectPromise) => {
        const child = spawn(process.execPath, wranglerArgs, { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        let err = "";
        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk) => { out += chunk; });
        child.stderr.on("data", (chunk) => { err += chunk; });
        child.on("error", rejectPromise);
        child.on("close", (code) => (code === 0 ? resolvePromise(out) : rejectPromise(new Error(`Wrangler exited with ${code}.\n${err || out}`))));
      });
      const trimmed = text.trim();
      for (let index = 0; index < trimmed.length; index += 1) {
        if (trimmed[index] !== "[" && trimmed[index] !== "{") continue;
        try {
          const payload = JSON.parse(trimmed.slice(index));
          const entries = Array.isArray(payload) ? payload : [payload];
          const failed = entries.find((entry) => entry && entry.success === false);
          if (failed) throw new Error(failed.error || "D1 query failed.");
          return entries.find((entry) => Array.isArray(entry?.results))?.results ?? [];
        } catch (error) {
          if (error instanceof SyntaxError) continue;
          throw error;
        }
      }
      throw new Error(`Could not parse Wrangler output:\n${text}`);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  };
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------
const query = await createQuery();

const [categories, tags, patterns, patternTags, senses, forms, examples, questions, options, relations] = await Promise.all([
  query("SELECT slug, name_en, name_ru, sort_order FROM grammar_categories ORDER BY sort_order, id"),
  query("SELECT slug, label_en, label_ru, sort_order FROM grammar_tags ORDER BY sort_order, id"),
  query(`SELECT p.*, c.slug AS category_slug FROM grammar_patterns p
         LEFT JOIN grammar_categories c ON c.id = p.category_id ORDER BY p.id`),
  query(`SELECT pt.grammar_id, t.slug FROM grammar_pattern_tags pt
         JOIN grammar_tags t ON t.id = pt.tag_id ORDER BY pt.grammar_id, pt.sort_order, t.slug`),
  query("SELECT * FROM grammar_senses ORDER BY grammar_id, sort_order"),
  query("SELECT * FROM grammar_forms ORDER BY grammar_id, sort_order"),
  query(`SELECT e.*, f.form_key, s.sense_key FROM grammar_examples e
         LEFT JOIN grammar_forms f ON f.id = e.form_id
         LEFT JOIN grammar_senses s ON s.id = e.sense_id ORDER BY e.grammar_id, e.sort_order`),
  query("SELECT * FROM quiz_questions WHERE grammar_id IS NOT NULL ORDER BY grammar_id, id"),
  query("SELECT * FROM quiz_options ORDER BY question_id, sort_order"),
  query(`SELECT a.slug AS from_slug, b.slug AS to_slug, r.relation_type, r.note_en, r.note_ru
         FROM grammar_relations r
         JOIN grammar_patterns a ON a.id = r.grammar_id
         JOIN grammar_patterns b ON b.id = r.related_grammar_id
         ORDER BY r.grammar_id, r.related_grammar_id, r.relation_type`),
]);

const group = (rows, key) => {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
  }
  return map;
};

const tagsByGrammar = group(patternTags, "grammar_id");
const sensesByGrammar = group(senses, "grammar_id");
const formsByGrammar = group(forms, "grammar_id");
const examplesByGrammar = group(examples, "grammar_id");
const questionsByGrammar = group(questions, "grammar_id");
const optionsByQuestion = group(options, "question_id");

let datasetMeta = {};
for (const candidate of metadataSourcePaths) {
  try {
    datasetMeta = JSON.parse(await readFile(candidate, "utf8")).dataset || {};
    break;
  } catch {
    // try the next candidate
  }
}
if (!Object.keys(datasetMeta).length) console.warn("No dataset metadata source found; using minimal dataset metadata.");

const output = {
  dataset: {
    ...datasetMeta,
    id: datasetMeta.id || "grammar-daily-core-v2",
    version: datasetMeta.version || "2.0.0",
    schema_version: "3.0.0",
    exported_at: new Date().toISOString().slice(0, 10),
  },
  categories,
  tags,
  patterns: patterns.map((p) => ({
    id: p.id,
    slug: p.slug,
    pattern: p.pattern,
    reading: p.reading ?? null,
    romaji: p.romaji ?? null,
    meaning_en: p.meaning_en,
    meaning_ru: p.meaning_ru,
    explanation_en: p.explanation_en,
    explanation_ru: p.explanation_ru,
    notes_en: p.notes_en ?? null,
    notes_ru: p.notes_ru ?? null,
    jlpt_level: p.jlpt_level ?? null,
    category_slug: p.category_slug ?? null,
    formality: p.formality,
    register_note_en: p.register_note_en ?? null,
    register_note_ru: p.register_note_ru ?? null,
    learning_priority: p.learning_priority ?? null,
    is_core: p.is_core,
    content_tier: p.content_tier,
    publication_status: p.publication_status,
    editorial_review_status: p.editorial_review_status,
    reviewed_at: p.reviewed_at ?? null,
    tags: (tagsByGrammar.get(p.id) || []).map((row) => row.slug),
    senses: (sensesByGrammar.get(p.id) || []).map((s) => ({
      sense_key: s.sense_key,
      meaning_en: s.meaning_en,
      meaning_ru: s.meaning_ru,
      nuance_en: s.nuance_en ?? null,
      nuance_ru: s.nuance_ru ?? null,
      sort_order: s.sort_order,
    })),
    forms: (formsByGrammar.get(p.id) || []).map((f) => ({
      form_key: f.form_key,
      formality: f.formality,
      structure: f.structure,
      attaches_to_en: f.attaches_to_en ?? null,
      attaches_to_ru: f.attaches_to_ru ?? null,
      rule_en: f.rule_en,
      rule_ru: f.rule_ru,
      note_en: f.note_en ?? null,
      note_ru: f.note_ru ?? null,
      sort_order: f.sort_order,
    })),
    examples: (examplesByGrammar.get(p.id) || []).map((e) => ({
      example_key: e.content_key,
      form_key: e.form_key ?? null,
      sense_key: e.sense_key ?? null,
      japanese: e.japanese,
      furigana: e.furigana ?? null,
      translation_en: e.translation_en,
      translation_ru: e.translation_ru,
      formality: e.formality,
      context_note_en: e.context_note_en ?? null,
      context_note_ru: e.context_note_ru ?? null,
      content_tier: e.content_tier,
      editorial_review_status: e.editorial_review_status,
      sort_order: e.sort_order,
    })),
    quizzes: (questionsByGrammar.get(p.id) || []).map((q) => ({
      question_key: q.content_key,
      question_type: q.question_type,
      prompt_en: q.prompt_en,
      prompt_ru: q.prompt_ru,
      prompt_ja: q.prompt_ja ?? null,
      explanation_en: q.explanation_en ?? null,
      explanation_ru: q.explanation_ru ?? null,
      difficulty: q.difficulty,
      content_tier: q.content_tier,
      publication_status: q.publication_status,
      editorial_review_status: q.editorial_review_status,
      options: (optionsByQuestion.get(q.id) || []).map((o) => ({
        option_key: o.option_key,
        text: o.option_text,
        correct: Boolean(o.is_correct),
        explanation_en: o.explanation_en ?? null,
        explanation_ru: o.explanation_ru ?? null,
        sort_order: o.sort_order,
      })),
    })),
  })),
  relations: relations.map((r) => ({
    from: r.from_slug,
    to: r.to_slug,
    type: r.relation_type,
    note_en: r.note_en,
    note_ru: r.note_ru,
  })),
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");

const count = (selector) => output.patterns.reduce((sum, p) => sum + selector(p).length, 0);
console.log(`Exported ${outputPath}`);
console.log(`Patterns: ${output.patterns.length}, forms: ${count((p) => p.forms)}, examples: ${count((p) => p.examples)}, quizzes: ${count((p) => p.quizzes)}`);
console.log(`Tags: ${output.tags.length}, relations: ${output.relations.length}`);
