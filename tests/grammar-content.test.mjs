import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const datasetPath = resolve("database/content/grammar-daily-core-v3-bilingual.json");
const dataset = JSON.parse(await readFile(datasetPath, "utf8"));

const FORMALITY = ["very_casual", "casual", "neutral", "polite", "formal"];
const TIERS = ["free", "premium"];
const PUBLICATION = ["draft", "published", "archived"];
const EDITORIAL = ["ai_drafted", "editorially_reviewed", "native_reviewed"];

function nonEmpty(value, label) {
  assert.equal(typeof value, "string", `${label} must be a string`);
  assert.ok(value.trim().length > 0, `${label} must not be empty`);
}

// Optional bilingual pair: both languages present or both null.
function optionalPair(object, base, label) {
  const en = object[`${base}_en`];
  const ru = object[`${base}_ru`];
  assert.equal(en === null, ru === null, `${label}: ${base}_en and ${base}_ru must both be set or both be null`);
  if (en !== null) {
    nonEmpty(en, `${label}.${base}_en`);
    nonEmpty(ru, `${label}.${base}_ru`);
  }
}

test("v3 dataset has unique patterns with valid workflow fields", () => {
  assert.equal(dataset.dataset.schema_version, "3.0.0");
  assert.ok(dataset.patterns.length >= 30);
  assert.equal(new Set(dataset.patterns.map((item) => item.slug)).size, dataset.patterns.length);
  assert.equal(new Set(dataset.patterns.map((item) => item.id)).size, dataset.patterns.length);
  for (const pattern of dataset.patterns) {
    assert.ok(TIERS.includes(pattern.content_tier), pattern.slug);
    assert.ok(PUBLICATION.includes(pattern.publication_status), pattern.slug);
    assert.ok(EDITORIAL.includes(pattern.editorial_review_status), pattern.slug);
    assert.ok(FORMALITY.includes(pattern.formality), `${pattern.slug}: formality`);
  }
});

test("dataset metadata, categories and tags are bilingual", () => {
  for (const field of ["title_en", "title_ru", "description_en", "description_ru", "jlpt_notice_en", "jlpt_notice_ru", "review_policy_en", "review_policy_ru"]) {
    nonEmpty(dataset.dataset[field], `dataset.${field}`);
  }
  for (const category of dataset.categories) {
    nonEmpty(category.name_en, `${category.slug}.name_en`);
    nonEmpty(category.name_ru, `${category.slug}.name_ru`);
  }
  assert.equal(new Set(dataset.tags.map((tag) => tag.slug)).size, dataset.tags.length);
  for (const tag of dataset.tags) {
    nonEmpty(tag.label_en, `tag ${tag.slug}.label_en`);
    nonEmpty(tag.label_ru, `tag ${tag.slug}.label_ru`);
  }
});

test("all learner-facing pattern fields have explicit English and Russian values", () => {
  const tagSlugs = new Set(dataset.tags.map((tag) => tag.slug));
  for (const pattern of dataset.patterns) {
    for (const field of ["meaning_en", "meaning_ru", "explanation_en", "explanation_ru"]) nonEmpty(pattern[field], `${pattern.slug}.${field}`);
    optionalPair(pattern, "notes", pattern.slug);
    optionalPair(pattern, "register_note", pattern.slug);
    for (const slug of pattern.tags) assert.ok(tagSlugs.has(slug), `${pattern.slug}: unknown tag ${slug}`);
    for (const legacy of ["formation_casual_en", "formation_polite_en", "connection_summary_en", "register", "register_label_en", "tag_labels", "jlpt_level_basis"]) {
      assert.equal(legacy in pattern, false, `${pattern.slug}: legacy field ${legacy} must not exist in v3`);
    }
  }
});

test("forms are bilingual and every example points at a form of its own pattern", () => {
  for (const pattern of dataset.patterns) {
    assert.ok(pattern.forms.length >= 1, `${pattern.slug}: at least one form`);
    const formKeys = new Set(pattern.forms.map((form) => form.form_key));
    assert.equal(formKeys.size, pattern.forms.length, `${pattern.slug}: duplicate form keys`);
    assert.equal(new Set(pattern.forms.map((form) => form.sort_order)).size, pattern.forms.length, `${pattern.slug}: duplicate form order`);
    for (const form of pattern.forms) {
      assert.ok(FORMALITY.includes(form.formality), `${form.form_key}: formality`);
      for (const field of ["structure", "rule_en", "rule_ru"]) nonEmpty(form[field], `${form.form_key}.${field}`);
      optionalPair(form, "attaches_to", form.form_key);
      optionalPair(form, "note", form.form_key);
    }
    assert.ok(pattern.examples.length >= 1, `${pattern.slug}: at least one example`);
    const senseKeys = new Set(pattern.senses.map((sense) => sense.sense_key));
    for (const example of pattern.examples) {
      assert.ok(example.form_key === null || formKeys.has(example.form_key), `${example.example_key}: form_key must belong to ${pattern.slug}`);
      assert.ok(example.sense_key === null || senseKeys.has(example.sense_key), `${example.example_key}: sense_key must belong to ${pattern.slug}`);
      for (const field of ["japanese", "translation_en", "translation_ru"]) nonEmpty(example[field], `${example.example_key}.${field}`);
      optionalPair(example, "context_note", example.example_key);
      assert.ok(FORMALITY.includes(example.formality), example.example_key);
      assert.ok(TIERS.includes(example.content_tier), example.example_key);
      if (pattern.content_tier === "premium") assert.notEqual(example.content_tier, "free", `${example.example_key}: free example under a premium pattern`);
    }
  }
});

test("senses, quizzes and relations are bilingual", () => {
  const ids = new Map(dataset.patterns.map((pattern) => [pattern.slug, pattern.id]));
  for (const pattern of dataset.patterns) {
    assert.ok(pattern.senses.length >= 1, pattern.slug);
    for (const sense of pattern.senses) {
      for (const field of ["meaning_en", "meaning_ru"]) nonEmpty(sense[field], `${pattern.slug}.sense.${field}`);
      optionalPair(sense, "nuance", `${pattern.slug}.sense`);
    }
    for (const quiz of pattern.quizzes) {
      for (const field of ["prompt_en", "prompt_ru"]) nonEmpty(quiz[field], `${quiz.question_key}.${field}`);
      optionalPair(quiz, "explanation", quiz.question_key);
      assert.ok(quiz.options.length >= 2, quiz.question_key);
      const correct = quiz.options.filter((option) => option.correct).length;
      if (quiz.question_type === "multiple_choice") assert.equal(correct, 1, quiz.question_key);
      else assert.ok(correct >= 1, quiz.question_key);
      for (const option of quiz.options) {
        nonEmpty(option.text, `${option.option_key}.text`);
        optionalPair(option, "explanation", option.option_key);
      }
    }
  }
  const seen = new Set();
  for (const relation of dataset.relations) {
    const label = `relation ${relation.from}->${relation.to}`;
    assert.ok(ids.has(relation.from) && ids.has(relation.to), `${label}: unknown pattern`);
    assert.ok(ids.get(relation.from) < ids.get(relation.to), `${label}: symmetric relations are stored once, lower id first`);
    const key = `${relation.from}|${relation.to}|${relation.type}`;
    assert.equal(seen.has(key), false, `${label}: duplicate`);
    seen.add(key);
    nonEmpty(relation.note_en, `${label}.note_en`);
    nonEmpty(relation.note_ru, `${label}.note_ru`);
  }
});

test("every example has furigana that matches its sentence, and every form has an example", () => {
  const strip = (value) => value.replace(/\[[^\]]*\]/gu, "");
  for (const pattern of dataset.patterns) {
    for (const example of pattern.examples) {
      nonEmpty(example.furigana, `${example.example_key}.furigana`);
      assert.equal(strip(example.furigana), example.japanese, `${example.example_key}: furigana must match the sentence once readings are removed`);
      assert.ok(example.form_key, `${example.example_key}: example must point at a form`);
    }
    for (const form of pattern.forms) {
      assert.ok(pattern.examples.some((example) => example.form_key === form.form_key), `${form.form_key}: form has no example`);
    }
  }
});

test("every pattern has at least one relation and terminology is consistent", () => {
  const related = new Set(dataset.relations.flatMap((relation) => [relation.from, relation.to]));
  for (const pattern of dataset.patterns) assert.ok(related.has(pattern.slug), `${pattern.slug}: no relation`);
  const text = JSON.stringify(dataset);
  assert.equal(/обычн(ая|ой|ую|ые) форм/iu.test(text), false, "use «простая форма», not «обычная форма»");
});
