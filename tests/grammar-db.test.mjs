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

  const polite = await get("/api/public/grammar?preview=1&formality=polite");
  assert.ok(polite.body.items.length >= 1);
  assert.ok(polite.body.items.every((item) => item.formality === "polite"));

  const badFormality = await get("/api/public/grammar?preview=1&formality=sparkly");
  assert.equal(badFormality.status, 400);

  const search = await get("/api/public/grammar?preview=1&q=" + encodeURIComponent("Неуверенность"));
  assert.ok(search.body.items.some((item) => item.slug === "kamo-shirenai"), "search covers tag labels");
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
