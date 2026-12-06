import { json, parsePathInteger } from "../lib/http.js";
import { getPaginationParams, createPagination } from "../lib/pagination.js";
import { resolvePreviewMode } from "../lib/preview-access.js";

function visibilityWhere(alias, preview) {
  return preview
    ? `${alias}.publication_status <> 'archived'`
    : `${alias}.publication_status = 'published'
       AND ${alias}.content_tier = 'free'
       AND ${alias}.editorial_review_status IN ('editorially_reviewed', 'native_reviewed')`;
}

const FORMALITY_LEVELS = ["very_casual", "casual", "neutral", "polite", "formal"];

function mapTagRows(rows) {
  const byGrammar = new Map();
  for (const row of rows || []) {
    if (!byGrammar.has(row.grammar_id)) byGrammar.set(row.grammar_id, []);
    byGrammar.get(row.grammar_id).push({ slug: row.slug, labelEn: row.label_en, labelRu: row.label_ru });
  }
  return byGrammar;
}

async function readTagsFor(db, ids) {
  if (!ids.length) return new Map();
  const placeholders = ids.map(() => "?").join(", ");
  const result = await db.prepare(`
    SELECT pt.grammar_id, t.slug, t.label_en, t.label_ru
    FROM grammar_pattern_tags pt
    JOIN grammar_tags t ON t.id = pt.tag_id
    WHERE pt.grammar_id IN (${placeholders})
    ORDER BY pt.grammar_id, pt.sort_order, t.slug
  `).bind(...ids).all();
  return mapTagRows(result.results);
}

async function readGrammar(db, id, preview) {
  const pattern = await db.prepare(`
    SELECT p.*, c.slug AS category_slug, c.name_en AS category_name_en,
           c.name_ru AS category_name_ru
    FROM grammar_patterns p
    LEFT JOIN grammar_categories c ON c.id = p.category_id
    WHERE p.id = ? AND ${visibilityWhere("p", preview)}
    LIMIT 1
  `).bind(id).first();

  if (!pattern) return null;

  const exampleVisibility = preview
    ? "1 = 1"
    : "content_tier = 'free' AND editorial_review_status IN ('editorially_reviewed', 'native_reviewed')";
  const relationVisibility = visibilityWhere("p", preview);

  const [examples, relations, senses, forms, tags, sources] = await Promise.all([
    db.prepare(`
      SELECT e.content_key, e.japanese, e.furigana, e.translation_en, e.translation_ru, e.formality,
             e.context_note_en, e.context_note_ru, e.sort_order, e.content_tier,
             f.form_key, s.sort_order AS sense_order
      FROM grammar_examples e
      LEFT JOIN grammar_forms f ON f.id = e.form_id
      LEFT JOIN grammar_senses s ON s.id = e.sense_id
      WHERE e.grammar_id = ? AND ${exampleVisibility}
      ORDER BY e.sort_order
    `).bind(id).all(),
    db.prepare(`
      SELECT p.id, p.slug, p.pattern, p.meaning_en, p.meaning_ru,
             r.relation_type, r.note_en, r.note_ru
      FROM grammar_relations r
      JOIN grammar_patterns p
        ON p.id = CASE WHEN r.grammar_id = ? THEN r.related_grammar_id ELSE r.grammar_id END
      WHERE (r.grammar_id = ? OR r.related_grammar_id = ?) AND ${relationVisibility}
      ORDER BY COALESCE(p.learning_priority, 9999), p.id
    `).bind(id, id, id).all(),
    db.prepare(`
      SELECT meaning_en, meaning_ru, nuance_en, nuance_ru, sort_order
      FROM grammar_senses WHERE grammar_id = ? ORDER BY sort_order
    `).bind(id).all(),
    db.prepare(`
      SELECT form_key, formality, structure, attaches_to_en, attaches_to_ru,
             rule_en, rule_ru, note_en, note_ru, sort_order
      FROM grammar_forms WHERE grammar_id = ? ORDER BY sort_order
    `).bind(id).all(),
    readTagsFor(db, [id]),
    db.prepare(`
      SELECT s.source_name, s.source_version, s.source_url,
             s.license_identifier, s.license_url, s.attribution_text,
             cp.relationship, cp.source_record_ref, cp.modification_note
      FROM content_provenance cp
      JOIN content_sources s ON s.source_key = cp.source_key
      WHERE (cp.content_type = 'grammar_pattern' AND cp.content_key = ?)
         OR (cp.content_type = 'grammar_dataset' AND cp.content_key = 'grammar-daily-core-v2')
      ORDER BY s.source_name
    `).bind(pattern.slug).all(),
  ]);

  const patternTags = tags.get(pattern.id) || [];

  return {
    id: pattern.id,
    slug: pattern.slug,
    pattern: pattern.pattern,
    reading: pattern.reading ?? pattern.pattern,
    romaji: pattern.romaji,
    meaningEn: pattern.meaning_en,
    meaningRu: pattern.meaning_ru,
    jlptLevel: pattern.jlpt_level,
    formality: pattern.formality,
    registerNoteEn: pattern.register_note_en,
    registerNoteRu: pattern.register_note_ru,
    explanationEn: pattern.explanation_en,
    explanationRu: pattern.explanation_ru,
    notesEn: pattern.notes_en,
    notesRu: pattern.notes_ru,
    tags: patternTags.map((tag) => tag.slug),
    tagLabels: patternTags,
    learningPriority: pattern.learning_priority,
    isCore: Boolean(pattern.is_core),
    contentTier: pattern.content_tier,
    publicationStatus: pattern.publication_status,
    editorialReviewStatus: pattern.editorial_review_status,
    ...(preview ? { previewMode: true } : {}),
    category: pattern.category_slug ? {
      slug: pattern.category_slug,
      nameEn: pattern.category_name_en,
      nameRu: pattern.category_name_ru,
    } : null,
    senses: (senses.results || []).map((item) => ({
      meaningEn: item.meaning_en,
      meaningRu: item.meaning_ru,
      nuanceEn: item.nuance_en,
      nuanceRu: item.nuance_ru,
      order: item.sort_order,
    })),
    forms: (forms.results || []).map((item) => ({
      key: item.form_key,
      formality: item.formality,
      structure: item.structure,
      attachesToEn: item.attaches_to_en,
      attachesToRu: item.attaches_to_ru,
      ruleEn: item.rule_en,
      ruleRu: item.rule_ru,
      noteEn: item.note_en,
      noteRu: item.note_ru,
      order: item.sort_order,
    })),
    examples: (examples.results || []).map((item) => ({
      key: item.content_key,
      formKey: item.form_key ?? null,
      senseOrder: item.sense_order ?? null,
      japanese: item.japanese,
      furigana: item.furigana,
      translationEn: item.translation_en,
      translationRu: item.translation_ru,
      formality: item.formality,
      contextNoteEn: item.context_note_en,
      contextNoteRu: item.context_note_ru,
      contentTier: item.content_tier,
      order: item.sort_order,
    })),
    related: (relations.results || []).map((item) => ({
      id: item.id,
      slug: item.slug,
      pattern: item.pattern,
      meaningEn: item.meaning_en,
      meaningRu: item.meaning_ru,
      relationType: item.relation_type,
      noteEn: item.note_en,
      noteRu: item.note_ru,
    })),
    sources: (sources.results || []).map((item) => ({
      name: item.source_name,
      version: item.source_version,
      url: item.source_url,
      license: item.license_identifier,
      licenseUrl: item.license_url,
      attribution: item.attribution_text,
      relationship: item.relationship,
      sourceRecordRef: item.source_record_ref,
      modifications: item.modification_note,
    })),
  };
}

const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"];

async function readGrammarSpecs(db, preview) {
  const visibility = visibilityWhere("p", preview);

  const [categoriesResult, tagsResult] = await Promise.all([
    db.prepare(`
      SELECT DISTINCT c.slug, c.name_en, c.name_ru, c.sort_order
      FROM grammar_patterns p
      JOIN grammar_categories c ON c.id = p.category_id
      WHERE ${visibility}
      ORDER BY c.sort_order, c.name_en
    `).all(),
    db.prepare(`
      SELECT DISTINCT t.slug, t.label_en, t.label_ru, t.sort_order
      FROM grammar_patterns p
      JOIN grammar_pattern_tags pt ON pt.grammar_id = p.id
      JOIN grammar_tags t ON t.id = pt.tag_id
      WHERE ${visibility}
      ORDER BY t.sort_order, t.label_en
    `).all(),
  ]);

  const response = {
    jlptLevels: JLPT_LEVELS,
    formalities: FORMALITY_LEVELS,
    coreValues: [true, false],
    categories: (categoriesResult.results || []).map((item) => ({
      slug: item.slug,
      nameEn: item.name_en,
      nameRu: item.name_ru,
    })),
    tags: (tagsResult.results || []).map((item) => ({
      slug: item.slug,
      labelEn: item.label_en,
      labelRu: item.label_ru,
    })),
  };

  if (preview) response.previewMode = true;
  return response;
}

function readOptionalFilter(url, name, maxLength = 100) {
  const value = url.searchParams.get(name);
  if (value === null) return { value: null };

  const normalized = value.trim();
  if (!normalized) return { value: null };
  if (normalized.length > maxLength) {
    return { error: `invalid_${name}`, status: 400 };
  }

  return { value: normalized };
}

function isSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(value);
}

function parseGrammarFilters(url) {
  const queryFilter = readOptionalFilter(url, "q", 100);
  const categoryFilter = readOptionalFilter(url, "category");
  const levelFilter = readOptionalFilter(url, "level", 2);
  const tagFilter = readOptionalFilter(url, "tag");
  const formalityFilter = readOptionalFilter(url, "formality", 20);
  const coreFilter = readOptionalFilter(url, "core", 5);

  for (const filter of [queryFilter, categoryFilter, levelFilter, tagFilter, formalityFilter, coreFilter]) {
    if (filter.error) return filter;
  }

  const query = queryFilter.value;
  const category = categoryFilter.value;
  const level = levelFilter.value?.toUpperCase() ?? null;
  const tag = tagFilter.value;
  const formality = formalityFilter.value?.toLowerCase() ?? null;
  const core = coreFilter.value?.toLowerCase() ?? null;

  if (category && !isSlug(category)) {
    return { error: "invalid_category", status: 400 };
  }
  if (tag && !isSlug(tag)) {
    return { error: "invalid_tag", status: 400 };
  }
  if (level && !JLPT_LEVELS.includes(level)) {
    return { error: "invalid_level", status: 400 };
  }
  if (formality && !FORMALITY_LEVELS.includes(formality)) {
    return { error: "invalid_formality", status: 400 };
  }

  let coreValue = null;
  if (core !== null) {
    if (["true", "1"].includes(core)) coreValue = 1;
    else if (["false", "0"].includes(core)) coreValue = 0;
    else return { error: "invalid_core", status: 400 };
  }

  return {
    filters: { query, category, level, tag, formality, coreValue },
  };
}

/**
 * Builds a common visibility + filter predicate. Facet queries omit their own
 * filter while retaining every other active filter (disjunctive faceting).
 */
function buildGrammarWhere(filters, preview, excludedFacet = null) {
  const conditions = [visibilityWhere("p", preview)];
  const params = [];

  if (filters.category && excludedFacet !== "category") {
    conditions.push("c.slug = ?");
    params.push(filters.category);
  }

  if (filters.level && excludedFacet !== "level") {
    conditions.push("p.jlpt_level = ?");
    params.push(filters.level);
  }

  if (filters.coreValue !== null && excludedFacet !== "core") {
    conditions.push("p.is_core = ?");
    params.push(filters.coreValue);
  }

  if (filters.tag && excludedFacet !== "tag") {
    conditions.push(`EXISTS (
      SELECT 1
      FROM grammar_pattern_tags pt
      JOIN grammar_tags t ON t.id = pt.tag_id
      WHERE pt.grammar_id = p.id AND t.slug = ?
    )`);
    params.push(filters.tag);
  }

  if (filters.formality && excludedFacet !== "formality") {
    conditions.push("p.formality = ?");
    params.push(filters.formality);
  }

  // Search is not a facet, so it remains active for every facet calculation.
  if (filters.query) {
    const searchableColumns = [
      "p.slug",
      "p.pattern",
      "p.reading",
      "p.romaji",
      "p.meaning_en",
      "p.meaning_ru",
      "p.explanation_en",
      "p.explanation_ru",
      "p.register_note_en",
      "p.register_note_ru",
      "c.name_en",
      "c.name_ru",
    ];

    const tagSearch = `EXISTS (
      SELECT 1
      FROM grammar_pattern_tags pt
      JOIN grammar_tags t ON t.id = pt.tag_id
      WHERE pt.grammar_id = p.id
        AND (instr(lower(t.slug), lower(?)) > 0
          OR instr(lower(t.label_en), lower(?)) > 0
          OR instr(lower(t.label_ru), lower(?)) > 0)
    )`;

    conditions.push(`(${[
      ...searchableColumns.map((column) => `instr(lower(COALESCE(${column}, '')), lower(?)) > 0`),
      tagSearch,
    ].join(" OR ")})`);
    params.push(...searchableColumns.map(() => filters.query), filters.query, filters.query, filters.query);
  }

  return {
    fromWhere: `
      FROM grammar_patterns p
      LEFT JOIN grammar_categories c ON c.id = p.category_id
      WHERE ${conditions.join(" AND ")}
    `,
    conditions,
    params,
  };
}

async function listGrammar(db, url, preview) {
  const parsed = parseGrammarFilters(url);
  if (parsed.error) return parsed;

  const { limit, offset } = getPaginationParams(url, { defaultLimit: 50 });
  const { fromWhere, params } = buildGrammarWhere(parsed.filters, preview);

  const [result, countResult] = await Promise.all([
    db.prepare(`
      SELECT p.id, p.slug, p.pattern, p.reading, p.romaji, p.meaning_en, p.meaning_ru,
             p.explanation_en, p.explanation_ru, p.jlpt_level,
             p.formality, p.register_note_en, p.register_note_ru,
             p.learning_priority, p.is_core, p.content_tier, p.publication_status,
             p.editorial_review_status,
             c.slug AS category_slug, c.name_en AS category_name_en, c.name_ru AS category_name_ru
      ${fromWhere}
      ORDER BY COALESCE(p.learning_priority, 9999), COALESCE(c.sort_order, 999), p.id
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all(),
    db.prepare(`
      SELECT COUNT(*) AS total
      ${fromWhere}
    `).bind(...params).first(),
  ]);

  const rows = result.results || [];
  const tagsByGrammar = await readTagsFor(db, rows.map((row) => row.id));

  const items = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    pattern: row.pattern,
    reading: row.reading ?? row.pattern,
    romaji: row.romaji,
    meaningEn: row.meaning_en,
    meaningRu: row.meaning_ru,
    explanationEn: row.explanation_en,
    explanationRu: row.explanation_ru,
    jlptLevel: row.jlpt_level,
    formality: row.formality,
    registerNoteEn: row.register_note_en,
    registerNoteRu: row.register_note_ru,
    learningPriority: row.learning_priority,
    isCore: Boolean(row.is_core),
    contentTier: row.content_tier,
    publicationStatus: row.publication_status,
    editorialReviewStatus: row.editorial_review_status,
    tags: (tagsByGrammar.get(row.id) || []).map((tag) => tag.slug),
    tagLabels: tagsByGrammar.get(row.id) || [],
    category: row.category_slug ? {
      slug: row.category_slug,
      nameEn: row.category_name_en,
      nameRu: row.category_name_ru,
    } : null,
  }));

  const response = {
    items,
    pagination: createPagination({
      limit,
      offset,
      returned: items.length,
      total: countResult?.total ?? 0,
    }),
  };

  if (preview) response.previewMode = true;
  return response;
}

async function listGrammarFacets(db, url, preview) {
  const parsed = parseGrammarFilters(url);
  if (parsed.error) return parsed;

  const filters = parsed.filters;
  const queries = [
    {
      name: "jlptLevels",
      filter: "level",
      sql: `
        SELECT p.jlpt_level AS value, COUNT(DISTINCT p.id) AS count
        FROM grammar_patterns p
        LEFT JOIN grammar_categories c ON c.id = p.category_id
        WHERE %s AND p.jlpt_level IS NOT NULL
        GROUP BY p.jlpt_level
        ORDER BY CASE p.jlpt_level
          WHEN 'N5' THEN 1 WHEN 'N4' THEN 2 WHEN 'N3' THEN 3 WHEN 'N2' THEN 4 WHEN 'N1' THEN 5 ELSE 6
        END
      `,
    },
    {
      name: "categories",
      filter: "category",
      sql: `
        SELECT c.slug AS value, COUNT(DISTINCT p.id) AS count
        FROM grammar_patterns p
        JOIN grammar_categories c ON c.id = p.category_id
        WHERE %s
        GROUP BY c.id, c.slug
        ORDER BY MIN(c.sort_order), c.slug
      `,
    },
    {
      name: "tags",
      filter: "tag",
      sql: `
        SELECT t.slug AS value, COUNT(DISTINCT p.id) AS count
        FROM grammar_patterns p
        LEFT JOIN grammar_categories c ON c.id = p.category_id
        JOIN grammar_pattern_tags pt ON pt.grammar_id = p.id
        JOIN grammar_tags t ON t.id = pt.tag_id
        WHERE %s
        GROUP BY t.id, t.slug
        ORDER BY MIN(t.sort_order), t.slug
      `,
    },
    {
      name: "formalities",
      filter: "formality",
      sql: `
        SELECT p.formality AS value, COUNT(DISTINCT p.id) AS count
        FROM grammar_patterns p
        LEFT JOIN grammar_categories c ON c.id = p.category_id
        WHERE %s
        GROUP BY p.formality
        ORDER BY CASE p.formality
          WHEN 'very_casual' THEN 1 WHEN 'casual' THEN 2 WHEN 'neutral' THEN 3 WHEN 'polite' THEN 4 WHEN 'formal' THEN 5 ELSE 6
        END
      `,
    },
    {
      name: "core",
      filter: "core",
      sql: `
        SELECT p.is_core AS value, COUNT(DISTINCT p.id) AS count
        FROM grammar_patterns p
        LEFT JOIN grammar_categories c ON c.id = p.category_id
        WHERE %s
        GROUP BY p.is_core
        ORDER BY p.is_core DESC
      `,
    },
  ];

  const results = await Promise.all(queries.map(async (query) => {
    const { conditions, params } = buildGrammarWhere(filters, preview, query.filter);
    const where = conditions.join(" AND ");
    const result = await db.prepare(query.sql.replace("%s", where)).bind(...params).all();
    return [query.name, (result.results || []).map((row) => ({
      value: query.name === "core" ? Boolean(row.value) : row.value,
      count: Number(row.count) || 0,
    }))];
  }));

  const response = Object.fromEntries(results);
  if (preview) response.previewMode = true;
  return response;
}

export async function handleGrammar({ request, env, url, segments, corsHeaders }) {
  const access = await resolvePreviewMode(request, url, env);
  if (access.error) return json({ error: access.error }, access.status, { ...corsHeaders, "Cache-Control": "no-store" });

  const preview = access.preview;
  const noStoreHeaders = { ...corsHeaders, "Cache-Control": "no-store" };
  const specsHeaders = preview
    ? noStoreHeaders
    : { ...corsHeaders, "Cache-Control": "public, max-age=300" };
  const facetsHeaders = preview
    ? noStoreHeaders
    : { ...corsHeaders, "Cache-Control": "public, max-age=30" };
  const listHeaders = preview ? noStoreHeaders : corsHeaders;

  if (segments.length === 2 && segments[1] === "specs") {
    const result = await readGrammarSpecs(env.DB, preview);
    return json(result, 200, specsHeaders);
  }

  if (segments.length === 2 && segments[1] === "facets") {
    const result = await listGrammarFacets(env.DB, url, preview);
    if (result.error) {
      const { status, ...error } = result;
      return json(error, status, facetsHeaders);
    }
    return json(result, 200, facetsHeaders);
  }

  if (segments.length === 1) {
    const result = await listGrammar(env.DB, url, preview);
    if (result.error) {
      const { status, ...error } = result;
      return json(error, status, listHeaders);
    }
    return json(result, 200, listHeaders);
  }
  if (segments.length !== 2) return null;

  const id = parsePathInteger(segments[1]);
  if (!id) return json({ error: "invalid_grammar_id" }, 400, corsHeaders);

  const pattern = await readGrammar(env.DB, id, preview);
  if (!pattern) return json({ error: "grammar_not_found", id }, 404, listHeaders);
  return json(pattern, 200, listHeaders);
}
