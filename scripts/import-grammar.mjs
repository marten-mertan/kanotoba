// Generates database/seeds/grammar-seed.sql from the grammar dataset JSON (schema 3.0.0).
//
// The database is the source of truth; this importer is meant for fresh environments (local DB,
// staging) and for applying reviewed JSON edits. By default it is non-destructive:
//   * workflow fields (publication_status, editorial_review_status, reviewed_at, content_tier)
//     are written on INSERT only and are NOT overwritten on conflict;
//   * nothing is deleted.
// Flags:
//   --sync-workflow   also overwrite workflow fields on existing rows
//   --prune           delete examples / forms / senses / quiz rows (and all relations) that are absent
//                     from the JSON, per pattern listed in the file. Patterns are never deleted.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadProjectEnv } from "./load-env.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const env = await loadProjectEnv();
const inputPath = resolve(root, env.KANOTOBA_GRAMMAR_SOURCE_PATH || "database/content/grammar-daily-core-v3-bilingual.json");
const outputPath = resolve(root, env.KANOTOBA_GRAMMAR_SEED_PATH || "database/seeds/grammar-seed.sql");
const syncWorkflow = process.argv.includes("--sync-workflow");
const prune = process.argv.includes("--prune");

const FORMALITY = ["very_casual", "casual", "neutral", "polite", "formal"];
const TIERS = ["free", "premium"];
const PUBLICATION = ["draft", "published", "archived"];
const EDITORIAL = ["ai_drafted", "editorially_reviewed", "native_reviewed"];
const QUESTION_TYPES = ["multiple_choice", "multi_select"];
const DIFFICULTY = ["beginner", "intermediate", "advanced"];
const RELATION_TYPES = ["contrast", "related"];

function sql(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function insert(table, columns, values, conflictSql = "") {
  return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.map(sql).join(", ")})${conflictSql};`;
}

const errors = [];
const fail = (message) => errors.push(message);
const isText = (value) => typeof value === "string" && value.trim().length > 0;

function requireText(object, key, label) {
  if (!isText(object?.[key])) fail(`${label}: missing non-empty ${key}`);
}

// A bilingual pair must be complete: both filled, or (when optional) both empty.
function requirePair(object, base, label, { optional = false } = {}) {
  const en = object?.[`${base}_en`];
  const ru = object?.[`${base}_ru`];
  if (optional && (en === null || en === undefined) && (ru === null || ru === undefined)) return;
  if (!isText(en)) fail(`${label}: ${base}_en must be a non-empty string${optional ? " (or both languages null)" : ""}`);
  if (!isText(ru)) fail(`${label}: ${base}_ru must be a non-empty string${optional ? " (or both languages null)" : ""}`);
}

function requireOneOf(object, key, allowed, label) {
  if (!allowed.includes(object?.[key])) fail(`${label}: ${key} must be one of ${allowed.join(", ")}`);
}

function uniqueCheck(values, label) {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value)) fail(`Duplicate ${label}: ${value}`);
    seen.add(value);
  }
}

const dataset = JSON.parse(await readFile(inputPath, "utf8"));
if (dataset.dataset?.schema_version !== "3.0.0") {
  throw new Error("Expected grammar dataset schema_version 3.0.0. Generate it with scripts/export-grammar.mjs.");
}
if (!Array.isArray(dataset.patterns) || dataset.patterns.length < 1) {
  throw new Error("Grammar dataset must contain at least one pattern.");
}

const tagSlugs = new Set((dataset.tags || []).map((tag) => tag.slug));
const categorySlugs = new Set((dataset.categories || []).map((category) => category.slug));
const patternById = new Map();
const patternBySlug = new Map();

for (const tag of dataset.tags || []) {
  requireText(tag, "slug", "tag");
  requirePair(tag, "label", `tag ${tag.slug}`);
}
for (const category of dataset.categories || []) {
  requireText(category, "slug", "category");
  requirePair(category, "name", `category ${category.slug}`);
}
uniqueCheck((dataset.tags || []).map((tag) => tag.slug), "tag slug");
uniqueCheck(dataset.patterns.map((pattern) => pattern.slug), "grammar slug");
uniqueCheck(dataset.patterns.map((pattern) => pattern.id), "grammar id");

const allKeys = { forms: [], senses: [], examples: [], questions: [], options: [] };

for (const pattern of dataset.patterns) {
  const label = pattern.slug || "pattern";
  if (!Number.isSafeInteger(pattern.id) || pattern.id < 1) fail(`${label}: id must be a positive integer.`);
  patternById.set(pattern.id, pattern);
  patternBySlug.set(pattern.slug, pattern);
  requireText(pattern, "slug", label);
  requireText(pattern, "pattern", label);
  requirePair(pattern, "meaning", label);
  requirePair(pattern, "explanation", label);
  requirePair(pattern, "notes", label, { optional: true });
  requirePair(pattern, "register_note", label, { optional: true });
  requireOneOf(pattern, "formality", FORMALITY, label);
  requireOneOf(pattern, "content_tier", TIERS, label);
  requireOneOf(pattern, "publication_status", PUBLICATION, label);
  requireOneOf(pattern, "editorial_review_status", EDITORIAL, label);
  if (pattern.jlpt_level !== null && !["N1", "N2", "N3", "N4", "N5"].includes(pattern.jlpt_level)) fail(`${label}: invalid jlpt_level`);
  if (pattern.category_slug && !categorySlugs.has(pattern.category_slug)) fail(`${label}: unknown category ${pattern.category_slug}`);
  if (![0, 1].includes(pattern.is_core)) fail(`${label}: is_core must be 0 or 1`);

  if (!Array.isArray(pattern.tags)) fail(`${label}: tags must be an array of tag slugs.`);
  for (const slug of pattern.tags || []) if (!tagSlugs.has(slug)) fail(`${label}: unknown tag ${slug}`);

  if (!Array.isArray(pattern.senses) || pattern.senses.length < 1) fail(`${label}: expected at least one sense.`);
  if (!Array.isArray(pattern.forms) || pattern.forms.length < 1) fail(`${label}: expected at least one form.`);
  if (!Array.isArray(pattern.examples) || pattern.examples.length < 1) fail(`${label}: expected at least one example.`);
  if (!Array.isArray(pattern.quizzes)) fail(`${label}: quizzes must be an array.`);

  const formKeys = new Set((pattern.forms || []).map((form) => form.form_key));
  const senseKeys = new Set((pattern.senses || []).map((sense) => sense.sense_key));

  for (const [index, sense] of (pattern.senses || []).entries()) {
    const where = `${label}.senses[${index}]`;
    requireText(sense, "sense_key", where);
    requirePair(sense, "meaning", where);
    requirePair(sense, "nuance", where, { optional: true });
    allKeys.senses.push(sense.sense_key);
  }
  for (const [index, form] of (pattern.forms || []).entries()) {
    const where = `${label}.forms[${index}]`;
    requireText(form, "form_key", where);
    requireText(form, "structure", where);
    requireOneOf(form, "formality", FORMALITY, where);
    requirePair(form, "rule", where);
    requirePair(form, "attaches_to", where, { optional: true });
    requirePair(form, "note", where, { optional: true });
    allKeys.forms.push(form.form_key);
  }
  for (const [index, example] of (pattern.examples || []).entries()) {
    const where = `${label}.examples[${index}]`;
    requireText(example, "example_key", where);
    requireText(example, "japanese", where);
    requirePair(example, "translation", where);
    requirePair(example, "context_note", where, { optional: true });
    requireOneOf(example, "formality", FORMALITY, where);
    requireOneOf(example, "content_tier", TIERS, where);
    requireOneOf(example, "editorial_review_status", EDITORIAL, where);
    if (example.form_key && !formKeys.has(example.form_key)) fail(`${where}: form_key ${example.form_key} is not a form of ${label}`);
    if (example.sense_key && !senseKeys.has(example.sense_key)) fail(`${where}: sense_key ${example.sense_key} is not a sense of ${label}`);
    if (pattern.content_tier === "premium" && example.content_tier === "free") fail(`${where}: a free example cannot belong to a premium pattern`);
    allKeys.examples.push(example.example_key);
  }
  for (const [index, quiz] of (pattern.quizzes || []).entries()) {
    const where = `${label}.quizzes[${index}]`;
    requireText(quiz, "question_key", where);
    requireOneOf(quiz, "question_type", QUESTION_TYPES, where);
    requireOneOf(quiz, "difficulty", DIFFICULTY, where);
    requireOneOf(quiz, "content_tier", TIERS, where);
    requireOneOf(quiz, "publication_status", PUBLICATION, where);
    requireOneOf(quiz, "editorial_review_status", EDITORIAL, where);
    requirePair(quiz, "prompt", where);
    requirePair(quiz, "explanation", where, { optional: true });
    if (pattern.content_tier === "premium" && quiz.content_tier === "free") fail(`${where}: a free question cannot belong to a premium pattern`);
    allKeys.questions.push(quiz.question_key);
    if (!Array.isArray(quiz.options) || quiz.options.length < 2) {
      fail(`${where}: expected at least two options.`);
      continue;
    }
    const correct = quiz.options.filter((option) => option.correct).length;
    if (quiz.question_type === "multiple_choice" && correct !== 1) fail(`${where}: multiple_choice needs exactly one correct option.`);
    if (quiz.question_type === "multi_select" && correct < 1) fail(`${where}: multi_select needs at least one correct option.`);
    for (const [optionIndex, option] of quiz.options.entries()) {
      const optionWhere = `${where}.options[${optionIndex}]`;
      requireText(option, "option_key", optionWhere);
      requireText(option, "text", optionWhere);
      requirePair(option, "explanation", optionWhere, { optional: true });
      allKeys.options.push(option.option_key);
    }
  }
}

for (const [name, keys] of Object.entries(allKeys)) uniqueCheck(keys, `${name} key`);

for (const [index, relation] of (dataset.relations || []).entries()) {
  const where = `relations[${index}] ${relation.from}->${relation.to}`;
  requireOneOf(relation, "type", RELATION_TYPES, where);
  requirePair(relation, "note", where);
  const from = patternBySlug.get(relation.from);
  const to = patternBySlug.get(relation.to);
  if (!from || !to) fail(`${where}: unknown pattern slug`);
  else if (from.id >= to.id) fail(`${where}: relations are symmetric and stored once; list the lower-id pattern as "from".`);
}
uniqueCheck((dataset.relations || []).map((r) => `${r.from}->${r.to}:${r.type}`), "relation");

if (errors.length) {
  throw new Error(`Grammar dataset validation failed (${errors.length}):\n- ${errors.slice(0, 40).join("\n- ")}${errors.length > 40 ? "\n- ..." : ""}`);
}

const sources = [
  {
    source_key: "kanotoba-editorial-v2",
    source_name: "Kanotoba Editorial Content",
    source_version: dataset.dataset.version,
    source_url: null,
    creator: "Kanotoba",
    license_identifier: "Proprietary — final terms to be confirmed",
    license_url: null,
    license_status: "not_assessed",
    usage_scope: "Original Kanotoba draft explanations, translations, examples and quizzes. Confirm contributor ownership and final terms before commercial launch.",
    attribution_text: "Original educational content prepared for Kanotoba; final licensing terms to be confirmed by the project owner.",
    notes: "AI-assisted editorial drafts. Not native-reviewed. External sources listed in dataset metadata were consulted as references; their prose and example sentences are not imported.",
    reviewed_at: null,
  },
  {
    source_key: "ninjal-bunkei-2026-01",
    source_name: "NINJAL Nihongo Bunkei Database",
    source_version: "2026.01",
    source_url: "https://repository.ninjal.ac.jp/records/2000610",
    creator: "NINJAL Research Department",
    license_identifier: null,
    license_url: null,
    license_status: "verify_before_redistribution",
    usage_scope: "reference_only; no NINJAL prose or examples are redistributed in this content pack",
    attribution_text: "Reference consulted: 日本語文型データベース（バージョン2026.01）, NINJAL Research Department.",
    notes: "The exact file-level license of the 2026.01 archive must be verified before redistributing any source material.",
    reviewed_at: null,
  },
  {
    source_key: "openjlpt-main",
    source_name: "OpenJLPT",
    source_version: "main",
    source_url: "https://github.com/evanclan/OpenJLPT",
    creator: "Evan Clan and contributors",
    license_identifier: "CC BY-SA 4.0",
    license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
    license_status: "verified",
    usage_scope: "reference_only; no OpenJLPT explanations or examples are copied into this pack",
    attribution_text: "OpenJLPT, https://github.com/evanclan/OpenJLPT, licensed under CC BY-SA 4.0.",
    notes: "Consulted only for coverage and approximate JLPT study grouping.",
    reviewed_at: "2026-11-14",
  },
  {
    source_key: "yokubi-main",
    source_name: "Yokubi — The Common Grammar Guide",
    source_version: "main",
    source_url: "https://yoku.bi/",
    creator: "Morgawr and Yokubi contributors",
    license_identifier: "CC BY 4.0",
    license_url: "https://creativecommons.org/licenses/by/4.0/",
    license_status: "verified",
    usage_scope: "reference_only; no Yokubi prose or examples are copied into this pack",
    attribution_text: "Yokubi — The Common Grammar Guide, https://yoku.bi/, licensed under CC BY 4.0.",
    notes: "Consulted as a reference for conversational usage and grammar grouping.",
    reviewed_at: "2026-11-14",
  },
];

const lines = [
  "-- Generated by scripts/import-grammar.mjs. Do not edit by hand.",
  `-- Dataset: ${dataset.dataset.id} v${dataset.dataset.version} (schema ${dataset.dataset.schema_version})`,
  `-- Mode: ${syncWorkflow ? "sync-workflow" : "preserve-workflow"}${prune ? ", prune" : ""}`,
  "PRAGMA foreign_keys = ON;",
  "",
];

for (const source of sources) {
  lines.push(insert("content_sources", [
    "source_key", "source_name", "source_version", "source_url", "creator", "license_identifier",
    "license_url", "license_status", "usage_scope", "attribution_text", "reviewed_at", "notes",
  ], [
    source.source_key, source.source_name, source.source_version, source.source_url, source.creator,
    source.license_identifier, source.license_url, source.license_status, source.usage_scope,
    source.attribution_text, source.reviewed_at, source.notes,
  ], ` ON CONFLICT(source_key) DO UPDATE SET
      source_name=excluded.source_name, source_version=excluded.source_version,
      source_url=excluded.source_url, creator=excluded.creator,
      license_identifier=excluded.license_identifier, license_url=excluded.license_url,
      license_status=excluded.license_status, usage_scope=excluded.usage_scope,
      attribution_text=excluded.attribution_text, reviewed_at=excluded.reviewed_at,
      notes=excluded.notes`));
}

function addProvenance(type, key, sourceKey, relationship, modification, attribution, sourceRef = null) {
  lines.push(insert("content_provenance", [
    "content_type", "content_key", "source_key", "relationship", "source_record_ref", "modification_note", "attribution_text",
  ], [type, key, sourceKey, relationship, sourceRef, modification, attribution],
  " ON CONFLICT(content_type, content_key, source_key, relationship) DO NOTHING"));
}

const EDITORIAL_SOURCE = "kanotoba-editorial-v2";
const ORIGINAL = "Original Kanotoba editorial content.";

addProvenance("grammar_dataset", dataset.dataset.id, EDITORIAL_SOURCE, "original",
  "Original Kanotoba bilingual dataset. AI-assisted draft; pending human Japanese-language review.", ORIGINAL);
for (const sourceKey of ["ninjal-bunkei-2026-01", "openjlpt-main", "yokubi-main"]) {
  addProvenance("grammar_dataset", dataset.dataset.id, sourceKey, "reference_consulted",
    "Consulted as a reference for grammar coverage and grouping. No source prose or example sentences copied.", null);
}

for (const category of dataset.categories || []) {
  lines.push(insert("grammar_categories", ["slug", "name_en", "name_ru", "sort_order"],
    [category.slug, category.name_en, category.name_ru, category.sort_order],
    " ON CONFLICT(slug) DO UPDATE SET name_en=excluded.name_en, name_ru=excluded.name_ru, sort_order=excluded.sort_order"));
  addProvenance("grammar_category", category.slug, EDITORIAL_SOURCE, "original",
    "Category name and grouping written for Kanotoba.", ORIGINAL);
}

for (const tag of dataset.tags || []) {
  lines.push(insert("grammar_tags", ["slug", "label_en", "label_ru", "sort_order"],
    [tag.slug, tag.label_en, tag.label_ru, tag.sort_order ?? 0],
    " ON CONFLICT(slug) DO UPDATE SET label_en=excluded.label_en, label_ru=excluded.label_ru, sort_order=excluded.sort_order"));
  addProvenance("grammar_tag", tag.slug, EDITORIAL_SOURCE, "original", "Tag label written for Kanotoba.", ORIGINAL);
}

const patternWorkflowUpdate = syncWorkflow
  ? `, content_tier=excluded.content_tier, publication_status=excluded.publication_status,
      editorial_review_status=excluded.editorial_review_status, reviewed_at=excluded.reviewed_at`
  : "";
const examplesWorkflowUpdate = syncWorkflow
  ? ", content_tier=excluded.content_tier, editorial_review_status=excluded.editorial_review_status"
  : "";
const quizWorkflowUpdate = syncWorkflow
  ? ", content_tier=excluded.content_tier, publication_status=excluded.publication_status, editorial_review_status=excluded.editorial_review_status"
  : "";

const inList = (values) => (values.length ? values.map(sql).join(", ") : "NULL");

for (const pattern of dataset.patterns) {
  const slugSql = sql(pattern.slug);
  const gid = `(SELECT id FROM grammar_patterns WHERE slug=${slugSql})`;

  lines.push(insert("grammar_patterns", [
    "id", "slug", "pattern", "reading", "romaji", "meaning_en", "meaning_ru", "explanation_en", "explanation_ru",
    "notes_en", "notes_ru", "jlpt_level", "category_id", "formality", "register_note_en", "register_note_ru",
    "learning_priority", "is_core", "content_tier", "publication_status", "editorial_review_status", "reviewed_at",
  ], [
    pattern.id, pattern.slug, pattern.pattern, pattern.reading, pattern.romaji, pattern.meaning_en, pattern.meaning_ru,
    pattern.explanation_en, pattern.explanation_ru, pattern.notes_en, pattern.notes_ru, pattern.jlpt_level, null,
    pattern.formality, pattern.register_note_en, pattern.register_note_ru, pattern.learning_priority, pattern.is_core,
    pattern.content_tier, pattern.publication_status, pattern.editorial_review_status, pattern.reviewed_at,
  ], ` ON CONFLICT(slug) DO UPDATE SET
      pattern=excluded.pattern, reading=excluded.reading, romaji=excluded.romaji,
      meaning_en=excluded.meaning_en, meaning_ru=excluded.meaning_ru,
      explanation_en=excluded.explanation_en, explanation_ru=excluded.explanation_ru,
      notes_en=excluded.notes_en, notes_ru=excluded.notes_ru, jlpt_level=excluded.jlpt_level,
      formality=excluded.formality, register_note_en=excluded.register_note_en,
      register_note_ru=excluded.register_note_ru, learning_priority=excluded.learning_priority,
      is_core=excluded.is_core${patternWorkflowUpdate},
      updated_at=CURRENT_TIMESTAMP`));
  lines.push(`UPDATE grammar_patterns SET category_id=${pattern.category_slug ? `(SELECT id FROM grammar_categories WHERE slug=${sql(pattern.category_slug)})` : "NULL"} WHERE slug=${slugSql};`);
  addProvenance("grammar_pattern", pattern.slug, EDITORIAL_SOURCE, "original",
    "Original Kanotoba explanation, translations and formation notes.", ORIGINAL);

  lines.push(`DELETE FROM grammar_pattern_tags WHERE grammar_id=${gid};`);
  for (const [index, tagSlug] of pattern.tags.entries()) {
    lines.push(`INSERT INTO grammar_pattern_tags (grammar_id, tag_id, sort_order)
      SELECT p.id, t.id, ${index} FROM grammar_patterns p, grammar_tags t
      WHERE p.slug=${slugSql} AND t.slug=${sql(tagSlug)};`);
  }

  for (const sense of pattern.senses) {
    lines.push(`INSERT INTO grammar_senses (sense_key, grammar_id, meaning_en, meaning_ru, nuance_en, nuance_ru, sort_order)
      SELECT ${sql(sense.sense_key)}, id, ${sql(sense.meaning_en)}, ${sql(sense.meaning_ru)}, ${sql(sense.nuance_en)}, ${sql(sense.nuance_ru)}, ${sql(sense.sort_order)}
      FROM grammar_patterns WHERE slug=${slugSql}
      ON CONFLICT(sense_key) DO UPDATE SET grammar_id=excluded.grammar_id,
        meaning_en=excluded.meaning_en, meaning_ru=excluded.meaning_ru,
        nuance_en=excluded.nuance_en, nuance_ru=excluded.nuance_ru, sort_order=excluded.sort_order;`);
    addProvenance("grammar_sense", sense.sense_key, EDITORIAL_SOURCE, "original",
      "Original bilingual sense description and nuance written for Kanotoba.", ORIGINAL);
  }

  for (const form of pattern.forms) {
    lines.push(`INSERT INTO grammar_forms (
      form_key, grammar_id, formality, structure, attaches_to_en, attaches_to_ru, rule_en, rule_ru, note_en, note_ru, sort_order
    ) SELECT ${sql(form.form_key)}, id, ${sql(form.formality)}, ${sql(form.structure)}, ${sql(form.attaches_to_en)}, ${sql(form.attaches_to_ru)},
      ${sql(form.rule_en)}, ${sql(form.rule_ru)}, ${sql(form.note_en)}, ${sql(form.note_ru)}, ${sql(form.sort_order)}
      FROM grammar_patterns WHERE slug=${slugSql}
      ON CONFLICT(form_key) DO UPDATE SET grammar_id=excluded.grammar_id, formality=excluded.formality,
        structure=excluded.structure, attaches_to_en=excluded.attaches_to_en, attaches_to_ru=excluded.attaches_to_ru,
        rule_en=excluded.rule_en, rule_ru=excluded.rule_ru, note_en=excluded.note_en, note_ru=excluded.note_ru,
        sort_order=excluded.sort_order;`);
    addProvenance("grammar_form", form.form_key, EDITORIAL_SOURCE, "original",
      "Original bilingual connection rule written for Kanotoba.", ORIGINAL);
  }

  for (const example of pattern.examples) {
    lines.push(`INSERT INTO grammar_examples (
      content_key, grammar_id, form_id, sense_id, japanese, furigana, translation_en, translation_ru, formality,
      context_note_en, context_note_ru, sort_order, content_tier, editorial_review_status
    ) SELECT ${sql(example.example_key)}, id,
      ${example.form_key ? `(SELECT id FROM grammar_forms WHERE form_key=${sql(example.form_key)})` : "NULL"},
      ${example.sense_key ? `(SELECT id FROM grammar_senses WHERE sense_key=${sql(example.sense_key)})` : "NULL"},
      ${sql(example.japanese)}, ${sql(example.furigana)}, ${sql(example.translation_en)}, ${sql(example.translation_ru)},
      ${sql(example.formality)}, ${sql(example.context_note_en)}, ${sql(example.context_note_ru)}, ${sql(example.sort_order)},
      ${sql(example.content_tier)}, ${sql(example.editorial_review_status)}
      FROM grammar_patterns WHERE slug=${slugSql}
      ON CONFLICT(content_key) DO UPDATE SET grammar_id=excluded.grammar_id, form_id=excluded.form_id,
        sense_id=excluded.sense_id, japanese=excluded.japanese, furigana=excluded.furigana,
        translation_en=excluded.translation_en, translation_ru=excluded.translation_ru,
        formality=excluded.formality, context_note_en=excluded.context_note_en,
        context_note_ru=excluded.context_note_ru, sort_order=excluded.sort_order${examplesWorkflowUpdate};`);
    addProvenance("grammar_example", example.example_key, EDITORIAL_SOURCE, "original",
      "Original Japanese sentence, bilingual translations and context note written for Kanotoba.",
      "Original Kanotoba example and translations.");
  }

  for (const quiz of pattern.quizzes) {
    lines.push(`INSERT INTO quiz_questions (
      content_key, grammar_id, kanji_id, question_type, prompt_en, prompt_ru, prompt_ja,
      explanation_en, explanation_ru, difficulty, content_tier, publication_status, editorial_review_status
    ) SELECT ${sql(quiz.question_key)}, id, NULL, ${sql(quiz.question_type)}, ${sql(quiz.prompt_en)}, ${sql(quiz.prompt_ru)},
      ${sql(quiz.prompt_ja)}, ${sql(quiz.explanation_en)}, ${sql(quiz.explanation_ru)}, ${sql(quiz.difficulty)},
      ${sql(quiz.content_tier)}, ${sql(quiz.publication_status)}, ${sql(quiz.editorial_review_status)}
      FROM grammar_patterns WHERE slug=${slugSql}
      ON CONFLICT(content_key) DO UPDATE SET grammar_id=excluded.grammar_id,
        question_type=excluded.question_type, prompt_en=excluded.prompt_en, prompt_ru=excluded.prompt_ru,
        prompt_ja=excluded.prompt_ja, explanation_en=excluded.explanation_en,
        explanation_ru=excluded.explanation_ru, difficulty=excluded.difficulty${quizWorkflowUpdate};`);
    addProvenance("quiz_question", quiz.question_key, EDITORIAL_SOURCE, "original",
      "Original bilingual question prompt and explanations written for Kanotoba.", "Original Kanotoba quiz content.");

    for (const option of quiz.options) {
      lines.push(`INSERT INTO quiz_options (
        option_key, question_id, option_text, is_correct, explanation_en, explanation_ru, sort_order
      ) SELECT ${sql(option.option_key)}, id, ${sql(option.text)}, ${option.correct ? 1 : 0},
        ${sql(option.explanation_en)}, ${sql(option.explanation_ru)}, ${sql(option.sort_order)}
        FROM quiz_questions WHERE content_key=${sql(quiz.question_key)}
        ON CONFLICT(option_key) DO UPDATE SET question_id=excluded.question_id,
          option_text=excluded.option_text, is_correct=excluded.is_correct,
          explanation_en=excluded.explanation_en, explanation_ru=excluded.explanation_ru,
          sort_order=excluded.sort_order;`);
      addProvenance("quiz_option", option.option_key, EDITORIAL_SOURCE, "original",
        "Original Japanese answer option and bilingual feedback written for Kanotoba.", "Original Kanotoba quiz content.");
    }
    if (prune) {
      lines.push(`DELETE FROM quiz_options WHERE question_id=(SELECT id FROM quiz_questions WHERE content_key=${sql(quiz.question_key)})
        AND option_key NOT IN (${inList(quiz.options.map((o) => o.option_key))});`);
    }
  }

  if (prune) {
    // Order matters: examples first (they reference forms and senses).
    lines.push(`DELETE FROM grammar_examples WHERE grammar_id=${gid} AND content_key NOT IN (${inList(pattern.examples.map((e) => e.example_key))});`);
    lines.push(`DELETE FROM grammar_forms WHERE grammar_id=${gid} AND form_key NOT IN (${inList(pattern.forms.map((f) => f.form_key))});`);
    lines.push(`DELETE FROM grammar_senses WHERE grammar_id=${gid} AND sense_key NOT IN (${inList(pattern.senses.map((s) => s.sense_key))});`);
    lines.push(`DELETE FROM quiz_questions WHERE grammar_id=${gid} AND content_key NOT IN (${inList(pattern.quizzes.map((q) => q.question_key))});`);
  }
}

if (prune) {
  // Tags that are no longer in the dataset (their links were rebuilt per pattern above).
  const tagList = (dataset.tags || []).map((tag) => tag.slug);
  lines.push(`DELETE FROM grammar_tags WHERE slug NOT IN (${inList(tagList)});`);
  lines.push(`DELETE FROM content_provenance WHERE content_type='grammar_tag' AND content_key NOT IN (${inList(tagList)});`);
  lines.push("DELETE FROM grammar_relations;");
}

// Relations are symmetric: stored once, lower id first (validated above).
for (const relation of dataset.relations || []) {
  const relationKey = `${relation.from}->${relation.to}:${relation.type}`;
  lines.push(`INSERT INTO grammar_relations (grammar_id, related_grammar_id, relation_type, note_en, note_ru)
    SELECT a.id, b.id, ${sql(relation.type)}, ${sql(relation.note_en)}, ${sql(relation.note_ru)}
    FROM grammar_patterns a, grammar_patterns b
    WHERE a.slug=${sql(relation.from)} AND b.slug=${sql(relation.to)}
    ON CONFLICT(grammar_id, related_grammar_id, relation_type) DO UPDATE SET
      note_en=excluded.note_en, note_ru=excluded.note_ru;`);
  addProvenance("grammar_relation", relationKey, EDITORIAL_SOURCE, "original",
    "Original bilingual comparison note written for Kanotoba.", ORIGINAL);
}

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${lines.join("\n")}\n`, "utf8");

const count = (selector) => dataset.patterns.reduce((sum, item) => sum + selector(item).length, 0);
console.log(`Generated ${outputPath}`);
console.log(`Patterns: ${dataset.patterns.length}, tags: ${(dataset.tags || []).length}, categories: ${(dataset.categories || []).length}`);
console.log(`Forms: ${count((p) => p.forms)}, examples: ${count((p) => p.examples)}, senses: ${count((p) => p.senses)}`);
console.log(`Quiz questions: ${count((p) => p.quizzes)}, options: ${count((p) => p.quizzes.flatMap((q) => q.options))}`);
console.log(`Relations: ${(dataset.relations || []).length}`);
console.log(syncWorkflow ? "Workflow fields will be overwritten (--sync-workflow)." : "Workflow fields are preserved on existing rows.");
console.log("All learner-facing descriptions passed bilingual import validation.");
