// Integration test: applies the real migrations to an in-memory SQLite database (foreign keys ON, as in D1),
// seeds it from the grammar dataset and exercises the Worker against it.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import worker from "../backend/src/index.js";
import { createD1, loadSqlite } from "./helpers/sqlite-d1.mjs";

const DatabaseSync = await loadSqlite();
const skip = DatabaseSync ? false : "node:sqlite is not available (Node 22.5+ required)";
const previewKey = "local-preview-key-0123456789abcdef0123456789";

function buildDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const dir = resolve(process.env.KANOTOBA_MIGRATIONS_DIR || "database/migrations");
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()) {
    db.exec("BEGIN");
    try {
      db.exec(readFileSync(join(dir, file), "utf8"));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${error.message}`);
    }
  }

  const seedPath = join(mkdtempSync(join(tmpdir(), "kanotoba-seed-")), "grammar-seed.sql");
  execFileSync(process.execPath, ["scripts/import-grammar.mjs"], {
    env: { ...process.env, KANOTOBA_GRAMMAR_SEED_PATH: seedPath },
    stdio: "pipe",
  });
  db.exec(readFileSync(seedPath, "utf8"));
  return db;
}

const db = skip ? null : buildDatabase();
const env = skip ? null : { DB: createD1(db), PREVIEW_API_KEY: previewKey, ALLOWED_ORIGINS: "https://app.example" };

async function get(path) {
  const response = await worker.fetch(new Request(`https://api.example${path}`, {
    headers: { "X-Kanotoba-Preview-Key": previewKey },
  }), env);
  return { status: response.status, body: await response.json() };
}

test("migrations leave no temporary tables behind", { skip }, () => {
  const leftovers = db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '\\_bak\\_%' ESCAPE '\\' OR name LIKE '\\_mig%' ESCAPE '\\'").all();
  assert.deepEqual(leftovers, []);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});

test("grammar list: tags, formality filter and tag search work in SQL", { skip }, async () => {
  const list = await get("/api/public/grammar?preview=1&limit=50");
  assert.equal(list.status, 200);
  assert.ok(list.body.items.length >= 30);
  const kamo = list.body.items.find((item) => item.slug === "kamo-shirenai");
  assert.ok(kamo.tags.includes("uncertainty"));
  assert.equal(kamo.tagLabels.find((tag) => tag.slug === "uncertainty").labelRu.length > 0, true);

  const byTag = await get("/api/public/grammar?preview=1&tag=uncertainty");
  assert.ok(byTag.body.items.some((item) => item.slug === "kamo-shirenai"));

  const filterSpecs = await get("/api/public/grammar/specs?preview=1");
  const categorySlug = filterSpecs.body.categories[0].slug;
  const byCategory = await get(`/api/public/grammar?preview=1&category=${encodeURIComponent(categorySlug)}`);
  assert.ok(byCategory.body.items.length > 0);
  assert.ok(byCategory.body.items.every((item) => item.category.slug === categorySlug));

  const level = filterSpecs.body.jlptLevels[0];
  const byLevel = await get(`/api/public/grammar?preview=1&level=${level}`);
  assert.ok(byLevel.body.items.length > 0);
  assert.ok(byLevel.body.items.every((item) => item.jlptLevel === level));

  const core = await get("/api/public/grammar?preview=1&core=true");
  assert.ok(core.body.items.length > 0);
  assert.ok(core.body.items.every((item) => item.isCore));

  const polite = await get("/api/public/grammar?preview=1&formality=polite");
  assert.ok(polite.body.items.length >= 1);
  assert.ok(polite.body.items.every((item) => item.formality === "polite"));

  const badFormality = await get("/api/public/grammar?preview=1&formality=sparkly");
  assert.equal(badFormality.status, 400);

  const search = await get("/api/public/grammar?preview=1&q=" + encodeURIComponent("Неуверенность"));
  assert.ok(search.body.items.some((item) => item.slug === "kamo-shirenai"), "search covers tag labels");
});

test("grammar specs expose dynamic dictionaries and fixed filter values with visibility rules", { skip }, async () => {
  const preview = await get("/api/public/grammar/specs?preview=1");
  assert.equal(preview.status, 200);
  assert.equal(preview.body.previewMode, true);
  assert.ok(preview.body.categories.length > 0);
  assert.ok(preview.body.tags.length > 0);
  assert.deepEqual(preview.body.jlptLevels, ["N5", "N4", "N3", "N2", "N1"]);
  assert.deepEqual(preview.body.formalities, ["very_casual", "casual", "neutral", "polite", "formal"]);
  assert.deepEqual(preview.body.coreValues, [true, false]);
  assert.ok(preview.body.categories.every((item) => item.slug && item.nameEn && item.nameRu));
  assert.ok(preview.body.tags.every((item) => item.slug && item.labelEn && item.labelRu));

  // The current seed is draft content, so dynamic dictionaries must not leak into public specs.
  const publicSpecs = await get("/api/public/grammar/specs");
  assert.equal(publicSpecs.status, 200);
  assert.equal("previewMode" in publicSpecs.body, false);
  assert.deepEqual(publicSpecs.body.categories, []);
  assert.deepEqual(publicSpecs.body.tags, []);
  assert.deepEqual(publicSpecs.body.jlptLevels, ["N5", "N4", "N3", "N2", "N1"]);
  assert.deepEqual(publicSpecs.body.formalities, ["very_casual", "casual", "neutral", "polite", "formal"]);
});

test("grammar facets calculate disjunctive counts and ignore pagination parameters", { skip }, async () => {
  const specs = await get("/api/public/grammar/specs?preview=1");
  const selectedCategory = specs.body.categories[0].slug;
  const selectedTag = specs.body.tags[0].slug;

  const categoryFacets = await get(`/api/public/grammar/facets?preview=1&category=${selectedCategory}`);
  assert.equal(categoryFacets.status, 200);
  assert.equal(categoryFacets.body.previewMode, true);
  assert.ok(categoryFacets.body.categories.some((item) => item.value === selectedCategory && item.count > 0));
  assert.ok(categoryFacets.body.categories.some((item) => item.value !== selectedCategory), "category facet omits its own active filter");

  const tagFacets = await get(`/api/public/grammar/facets?preview=1&tag=${selectedTag}`);
  assert.ok(tagFacets.body.tags.some((item) => item.value === selectedTag && item.count > 0));
  assert.ok(tagFacets.body.tags.some((item) => item.value !== selectedTag), "tag facet omits its own active filter");

  const plainFacets = await get(`/api/public/grammar/facets?preview=1&category=${selectedCategory}&tag=${selectedTag}`);
  const paginatedFacets = await get(`/api/public/grammar/facets?preview=1&category=${selectedCategory}&tag=${selectedTag}&page=3&limit=1&offset=2`);
  assert.deepEqual(paginatedFacets.body, plainFacets.body, "facets are independent of page, limit and offset");

  assert.ok(categoryFacets.body.jlptLevels.every((item) => item.count > 0));
  assert.ok(categoryFacets.body.categories.every((item) => Number.isInteger(item.count) && item.count > 0));
  assert.ok(categoryFacets.body.tags.every((item) => Number.isInteger(item.count) && item.count > 0));
  assert.ok(categoryFacets.body.formalities.every((item) => Number.isInteger(item.count) && item.count > 0));
  assert.ok(categoryFacets.body.core.every((item) => typeof item.value === "boolean" && Number.isInteger(item.count)));

  // Seed records are drafts: public facets must be empty, not leak draft counts.
  const publicFacets = await get("/api/public/grammar/facets");
  assert.equal(publicFacets.status, 200);
  assert.deepEqual(publicFacets.body.jlptLevels, []);
  assert.deepEqual(publicFacets.body.categories, []);
  assert.deepEqual(publicFacets.body.tags, []);
  assert.deepEqual(publicFacets.body.formalities, []);
  assert.deepEqual(publicFacets.body.core, []);
});

test("grammar facets validate filter values", { skip }, async () => {
  const invalidFormality = await get("/api/public/grammar/facets?preview=1&formality=sparkly");
  assert.equal(invalidFormality.status, 400);
  assert.deepEqual(invalidFormality.body, { error: "invalid_formality" });

  const invalidCategory = await get("/api/public/grammar/facets?preview=1&category=bad%20slug");
  assert.equal(invalidCategory.status, 400);
  assert.deepEqual(invalidCategory.body, { error: "invalid_category" });
});

test("grammar detail: forms carry their examples", { skip }, async () => {
  const detail = await get("/api/public/grammar/1?preview=1");
  assert.equal(detail.status, 200);
  const keys = detail.body.forms.map((form) => form.key);
  assert.ok(keys.length >= 2, "plain and polite forms");
  assert.ok(detail.body.forms.some((form) => form.formality === "polite"));
  for (const example of detail.body.examples) {
    assert.ok(keys.includes(example.formKey), `${example.key} references a form of the pattern`);
  }
  assert.equal(detail.body.reading.length > 0, true);
});

test("relations are symmetric: both patterns list each other", { skip }, async () => {
  const [kamo, deshou] = await Promise.all([get("/api/public/grammar/1?preview=1"), get("/api/public/grammar/30?preview=1")]);
  assert.ok(kamo.body.related.some((item) => item.slug === "deshou-darou"));
  assert.ok(deshou.body.related.some((item) => item.slug === "kamo-shirenai"));
});

test("quiz endpoint returns option text and kanji subject placeholder", { skip }, async () => {
  const quiz = await get("/api/public/quiz?preview=1&grammarId=1");
  assert.equal(quiz.status, 200);
  assert.equal(quiz.body.items.length, 1);
  assert.equal(quiz.body.items[0].kanjiId, null);
  assert.equal(quiz.body.items[0].options.length, 4);
  assert.ok(quiz.body.items[0].options.every((option) => typeof option.text === "string" && option.text.length > 0));
  assert.equal((await get("/api/public/quiz?preview=1&kanjiId=abc")).status, 400);
});

test("schema constraints protect the new structure", { skip }, () => {
  // Relations must be stored once with the lower id first.
  assert.throws(() => db.prepare(
    "INSERT INTO grammar_relations (grammar_id, related_grammar_id, relation_type, note_en, note_ru) VALUES (30, 1, 'related', 'x', 'x')",
  ).run(), /CHECK/);
  // A question needs exactly one subject.
  assert.throws(() => db.prepare(
    "INSERT INTO quiz_questions (content_key, prompt_en, prompt_ru) VALUES ('no-subject', 'p', 'p')",
  ).run(), /CHECK/);
  // Formality is a closed vocabulary.
  assert.throws(() => db.prepare("UPDATE grammar_forms SET formality = 'sparkly' WHERE id = 1").run(), /CHECK/);
  // Deleting a form detaches its examples instead of deleting them.
  const formId = db.prepare("SELECT form_id FROM grammar_examples WHERE id = 1").get().form_id;
  const before = db.prepare("SELECT COUNT(*) AS n FROM grammar_examples").get().n;
  db.prepare("DELETE FROM grammar_forms WHERE id = ?").run(formId);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM grammar_examples").get().n, before);
  assert.equal(db.prepare("SELECT form_id FROM grammar_examples WHERE id = 1").get().form_id, null);
});
