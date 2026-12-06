import test from "node:test";
import assert from "node:assert/strict";
import worker from "../backend/src/index.js";

const previewKey = "local-preview-key-0123456789abcdef0123456789";

function makeGrammarEnv() {
  const basePattern = {
    id: 1, slug: "kamo-shirenai", pattern: "〜かもしれない", reading: null,
    romaji: "kamo shirenai", meaning_en: "might; maybe", meaning_ru: "возможно; может быть",
    jlpt_level: "N4", formality: "neutral", register_note_en: null, register_note_ru: null,
    explanation_ru: "Выражает возможность.", explanation_en: "Expresses possibility.",
    notes_en: "A possibility, not a certainty.", notes_ru: "Возможность, а не уверенность.",
    learning_priority: 1, is_core: 1, content_tier: "free", publication_status: "published", editorial_review_status: "native_reviewed",
    category_slug: "possibility-opinion", category_name_en: "Possibility & opinions", category_name_ru: "Возможность и мнения",
  };
  return {
    PREVIEW_API_KEY: previewKey,
    ALLOWED_ORIGINS: "https://app.example",
    DB: {
      prepare(sql) {
        let params = [];
        return {
          bind(...values) { params = values; return this; },
          async first() {
            if (sql.includes("FROM grammar_patterns p") && sql.includes("WHERE p.id = ?")) {
              if (params[0] !== 1) return null;
              return { ...basePattern, publication_status: sql.includes("<> 'archived'") ? "draft" : "published" };
            }
            if (sql.includes("SELECT COUNT(*) AS total") && sql.includes("FROM grammar_patterns p")) {
              return { total: 1 };
            }
            throw new Error(`Unexpected first() SQL: ${sql}`);
          },
          async all() {
            if (sql.includes("SELECT DISTINCT c.slug")) return { results: [
              { slug: "possibility-opinion", name_en: "Possibility & opinions", name_ru: "Возможность и мнения", sort_order: 1 },
            ] };
            if (sql.includes("SELECT DISTINCT t.slug")) return { results: [
              { slug: "uncertainty", label_en: "Uncertainty", label_ru: "Неуверенность", sort_order: 1 },
            ] };
            if (sql.includes("GROUP BY p.jlpt_level")) return { results: [{ value: "N4", count: 1 }] };
            if (sql.includes("GROUP BY c.id, c.slug")) return { results: [{ value: "possibility-opinion", count: 1 }] };
            if (sql.includes("GROUP BY t.id, t.slug")) return { results: [{ value: "uncertainty", count: 1 }] };
            if (sql.includes("GROUP BY p.formality")) return { results: [{ value: "neutral", count: 1 }] };
            if (sql.includes("GROUP BY p.is_core")) return { results: [{ value: 1, count: 1 }] };
            if (sql.includes("FROM grammar_pattern_tags pt")) return { results: [
              { grammar_id: 1, slug: "uncertainty", label_en: "Uncertainty", label_ru: "Неуверенность" },
            ] };
            if (sql.includes("FROM grammar_patterns p") && sql.includes("LEFT JOIN grammar_categories")) {
              return { results: [{ ...basePattern, publication_status: sql.includes("<> 'archived'") ? "draft" : "published" }] };
            }
            if (sql.includes("FROM grammar_examples e")) return { results: [{
              content_key: "kamo-shirenai-example-1", japanese: "明日は少し遅れるかもしれない。", furigana: null,
              translation_en: "I might be a little late tomorrow.", translation_ru: "Возможно, завтра я немного опоздаю.",
              formality: "casual", context_note_en: "A cautious prediction.", context_note_ru: "Осторожное предположение.",
              content_tier: "free", sort_order: 1, form_key: "kamo-shirenai-form-1", sense_order: null,
            }] };
            if (sql.includes("FROM grammar_relations r")) return { results: [{
              id: 30, slug: "deshou-darou", pattern: "〜でしょう / 〜だろう", meaning_en: "probably", meaning_ru: "наверное",
              relation_type: "contrast", note_en: "More probable.", note_ru: "Более вероятно.",
            }] };
            if (sql.includes("FROM grammar_senses")) return { results: [{ meaning_en: "might", meaning_ru: "возможно", nuance_en: "Uncertain possibility.", nuance_ru: "Неуверенная возможность.", sort_order: 1 }] };
            if (sql.includes("FROM grammar_forms")) return { results: [{
              form_key: "kamo-shirenai-form-1", formality: "casual", structure: "〜かもしれない",
              attaches_to_en: "Plain form", attaches_to_ru: "Обычная форма",
              rule_ru: "Обычная форма + かもしれない", rule_en: "Plain form + かもしれない",
              note_en: null, note_ru: null, sort_order: 1,
            }] };
            if (sql.includes("FROM content_provenance")) return { results: [{
              source_name: "Kanotoba Editorial Content", source_version: "2.0.0", source_url: null,
              license_identifier: "Proprietary — to be confirmed", license_url: null,
              attribution_text: "Original draft content.", relationship: "original", source_record_ref: null,
              modification_note: "Original Kanotoba writing.",
            }] };
            throw new Error(`Unexpected all() SQL: ${sql}`);
          },
        };
      },
    },
  };
}

test("public grammar list returns localized fields and editorial status", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/public/grammar?core=true"), makeGrammarEnv());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].meaningEn, "might; maybe");
  assert.equal(body.items[0].meaningRu, "возможно; может быть");
  assert.equal(body.items[0].category.nameEn, "Possibility & opinions");
  assert.equal(body.items[0].category.nameRu, "Возможность и мнения");
  assert.deepEqual(body.items[0].tags, ["uncertainty"]);
  assert.deepEqual(body.items[0].tagLabels, [{ slug: "uncertainty", labelEn: "Uncertainty", labelRu: "Неуверенность" }]);
  assert.equal(body.items[0].reading, "〜かもしれない", "reading falls back to the pattern when it is not stored");
  assert.equal(body.items[0].formality, "neutral");
  assert.equal("registerLabelEn" in body.items[0], false);
  assert.equal("jlptLevelBasis" in body.items[0], false);
  assert.deepEqual(body.pagination, {
    limit: 50,
    offset: 0,
    returned: 1,
    total: 1,
    page: 1,
    totalPages: 1,
    hasPrevious: false,
    hasMore: false,
  });
});

test("grammar specs return visible dictionaries and fixed filter vocabularies", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/public/grammar/specs"), makeGrammarEnv());
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.categories, [{
    slug: "possibility-opinion",
    nameEn: "Possibility & opinions",
    nameRu: "Возможность и мнения",
  }]);
  assert.deepEqual(body.tags, [{
    slug: "uncertainty",
    labelEn: "Uncertainty",
    labelRu: "Неуверенность",
  }]);
  assert.deepEqual(body.jlptLevels, ["N5", "N4", "N3", "N2", "N1"]);
  assert.deepEqual(body.formalities, ["very_casual", "casual", "neutral", "polite", "formal"]);
  assert.deepEqual(body.coreValues, [true, false]);
  assert.equal("previewMode" in body, false);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
});

test("grammar specs support preview visibility", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/public/grammar/specs?preview=1", {
    headers: { "X-Kanotoba-Preview-Key": previewKey },
  }), makeGrammarEnv());
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.previewMode, true);
  assert.ok(body.categories.length > 0);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("grammar specs and facets require the preview key", async () => {
  const specsResponse = await worker.fetch(new Request("https://api.example/api/public/grammar/specs?preview=1"), makeGrammarEnv());
  const facetsResponse = await worker.fetch(new Request("https://api.example/api/public/grammar/facets?preview=1"), makeGrammarEnv());

  assert.equal(specsResponse.status, 403);
  assert.deepEqual(await specsResponse.json(), { error: "preview_access_denied" });
  assert.equal(facetsResponse.status, 403);
  assert.deepEqual(await facetsResponse.json(), { error: "preview_access_denied" });
});

test("grammar facets return counts and use preview visibility", async () => {
  const publicResponse = await worker.fetch(new Request("https://api.example/api/public/grammar/facets?level=N4"), makeGrammarEnv());
  const publicBody = await publicResponse.json();
  assert.equal(publicResponse.status, 200);
  assert.deepEqual(publicBody.jlptLevels, [{ value: "N4", count: 1 }]);
  assert.deepEqual(publicBody.categories, [{ value: "possibility-opinion", count: 1 }]);
  assert.deepEqual(publicBody.tags, [{ value: "uncertainty", count: 1 }]);
  assert.deepEqual(publicBody.formalities, [{ value: "neutral", count: 1 }]);
  assert.deepEqual(publicBody.core, [{ value: true, count: 1 }]);
  assert.equal(publicResponse.headers.get("Cache-Control"), "public, max-age=30");

  const previewResponse = await worker.fetch(new Request("https://api.example/api/public/grammar/facets?preview=1&level=N4", {
    headers: { "X-Kanotoba-Preview-Key": previewKey },
  }), makeGrammarEnv());
  const previewBody = await previewResponse.json();
  assert.equal(previewResponse.status, 200);
  assert.equal(previewBody.previewMode, true);
  assert.equal(previewResponse.headers.get("Cache-Control"), "no-store");
});

test("grammar facets validate filter values", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/public/grammar/facets?formality=sparkly"), makeGrammarEnv());
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "invalid_formality" });
});

test("grammar detail returns bilingual nested fields and source attribution", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/public/grammar/1"), makeGrammarEnv());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.pattern, "〜かもしれない");
  assert.equal(body.senses[0].nuanceEn, "Uncertain possibility.");
  assert.equal(body.senses[0].nuanceRu, "Неуверенная возможность.");
  assert.equal(body.forms[0].attachesToEn, "Plain form");
  assert.equal(body.forms[0].attachesToRu, "Обычная форма");
  assert.equal(body.forms[0].structure, "〜かもしれない");
  assert.equal("connections" in body, false);
  assert.equal(body.examples[0].formKey, body.forms[0].key, "examples point at the form they illustrate");
  assert.equal(body.examples[0].contextNoteEn, "A cautious prediction.");
  assert.equal(body.examples[0].contextNoteRu, "Осторожное предположение.");
  assert.equal(body.related[0].slug, "deshou-darou");
  assert.equal(body.sources[0].relationship, "original");
});

test("preview access can read drafts only with the preview header key", async () => {
  const denied = await worker.fetch(new Request("https://api.example/api/public/grammar?preview=1"), makeGrammarEnv());
  assert.equal(denied.status, 403);
  const allowed = await worker.fetch(new Request("https://api.example/api/public/grammar?preview=1", {
    headers: { "X-Kanotoba-Preview-Key": previewKey },
  }), makeGrammarEnv());
  const body = await allowed.json();
  assert.equal(allowed.status, 200);
  assert.equal(body.previewMode, true);
  assert.equal(body.items[0].publicationStatus, "draft");
  assert.equal(allowed.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(body.pagination, {
    limit: 50,
    offset: 0,
    returned: 1,
    total: 1,
    page: 1,
    totalPages: 1,
    hasPrevious: false,
    hasMore: false,
  });
});
