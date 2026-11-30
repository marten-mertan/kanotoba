-- 0005_grammar_restructure.sql
--
-- Restructures the grammar domain. Kanji tables are NOT touched.
--
--  * grammar_patterns: drops duplicate / legacy columns (formation_*, connection_summary_*,
--    tags_json, tag_labels_json, register JSON, register_label_*, editorial_version,
--    jlpt_level_basis); adds formality + register_note_*.
--  * grammar_connections + formation_* + polite notes  ->  grammar_forms
--    (a form is a concrete way to build / use the pattern; examples point at a form).
--  * grammar_examples: form_id (many examples per form), sense_id, formality; drops romaji and labels.
--  * tags JSON -> grammar_tags + grammar_pattern_tags.
--  * grammar_relations: symmetric, one row per unordered pair (grammar_id < related_grammar_id).
--  * quiz_questions: grammar_id OR kanji_id (exactly one), drops is_active; quiz_options: drops option_text_ja.
--  * content_provenance: CHECK extended with grammar_form / grammar_tag.
--
-- D1 always enforces foreign keys, and DROP TABLE on a parent cascades to children. Every table
-- touched here (and the two user tables that would be cascaded) is therefore copied into _bak_*
-- tables first and restored afterwards. A final assertion aborts the migration if row counts differ.

PRAGMA defer_foreign_keys = TRUE;

-- ---------------------------------------------------------------------------
-- 1. Backups
-- ---------------------------------------------------------------------------
CREATE TABLE _bak_grammar_patterns     AS SELECT * FROM grammar_patterns;
CREATE TABLE _bak_grammar_examples     AS SELECT * FROM grammar_examples;
CREATE TABLE _bak_grammar_relations    AS SELECT * FROM grammar_relations;
CREATE TABLE _bak_grammar_senses       AS SELECT * FROM grammar_senses;
CREATE TABLE _bak_grammar_connections  AS SELECT * FROM grammar_connections;
CREATE TABLE _bak_quiz_questions       AS SELECT * FROM quiz_questions;
CREATE TABLE _bak_quiz_options         AS SELECT * FROM quiz_options;
CREATE TABLE _bak_content_provenance   AS SELECT * FROM content_provenance;
CREATE TABLE _bak_user_grammar_progress AS SELECT * FROM user_grammar_progress;
CREATE TABLE _bak_user_quiz_attempts   AS SELECT * FROM user_quiz_attempts;

-- Helper data (regular tables, dropped at the end; D1 sessions are not guaranteed to share TEMP tables)
-- Polite-form structures were derived from the former formation_polite_* text.
-- Patterns that are NOT listed here had no distinct polite ending ("politeness is set by the
-- main clause", "no direct polite ending"); their formation_polite_* text moves to register_note_*.
CREATE TABLE _mig_polite_structure (slug TEXT PRIMARY KEY, structure TEXT NOT NULL);
INSERT INTO _mig_polite_structure (slug, structure) VALUES
  ('kamo-shirenai',            '〜かもしれません'),
  ('to-omou',                  '〜と思います'),
  ('n-desu',                   '〜んです / 〜なんです'),
  ('te-iru',                   '〜ています'),
  ('tai',                      '〜たいです'),
  ('te-miru',                  '〜てみます'),
  ('te-shimau',                '〜てしまいます'),
  ('te-oku',                   '〜ておきます'),
  ('ta-koto-ga-aru',           '〜たことがあります'),
  ('tari-tari-suru',           '〜たり〜たりします'),
  ('temo-ii',                  '〜てもいいです / 〜てもいいですか'),
  ('te-wa-ikenai',             '〜てはいけません'),
  ('nakute-mo-ii',             '〜なくてもいいです'),
  ('nakereba-naranai',         '〜なければなりません'),
  ('te-kudasai',               '〜てください'),
  ('te-moraemasu-ka',          '〜てもらえますか'),
  ('te-kureru',                '〜てくれます'),
  ('masen-ka',                 '〜ませんか'),
  ('mashou-you',               '〜ましょう'),
  ('tsumori',                  '〜つもりです'),
  ('yotei-da',                 '〜予定です'),
  ('koto-ni-suru',             '〜ことにします'),
  ('koto-ni-naru',             '〜ことになります'),
  ('hou-ga-ii',                '〜ほうがいいです'),
  ('souda-appearance',         '〜そうです（様態）'),
  ('souda-hearsay',            '〜そうです（伝聞）'),
  ('mitai-da',                 '〜みたいです'),
  ('rashii',                   '〜らしいです'),
  ('hazu-da',                  '〜はずです'),
  ('deshou-darou',             '〜でしょう'),
  ('kedo',                     '〜けれども / 〜ですが'),
  ('shi-reasons',              '〜ですし'),
  ('you-ni-naru',              '〜ようになります'),
  ('te-iku-kuru',              '〜ていきます / 〜てきます'),
  ('potential-form',           '可能形 + ます'),
  ('hoshii-want',              '〜がほしいです / 〜てほしいです'),
  ('naide-without-or-request', '〜ないでください');

-- ---------------------------------------------------------------------------
-- 2. Drop old tables (children first)
-- ---------------------------------------------------------------------------
DROP TABLE quiz_options;
DROP TABLE quiz_questions;          -- cascades user_quiz_attempts rows (backed up)
DROP TABLE grammar_examples;
DROP TABLE grammar_relations;
DROP TABLE grammar_senses;
DROP TABLE grammar_connections;
DROP TABLE grammar_patterns;        -- cascades user_grammar_progress rows (backed up)
DROP TABLE content_provenance;

-- ---------------------------------------------------------------------------
-- 3. New schema
-- ---------------------------------------------------------------------------
CREATE TABLE grammar_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    label_en TEXT NOT NULL,
    label_ru TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE grammar_patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    pattern TEXT NOT NULL,
    reading TEXT,                          -- NULL when identical to pattern
    romaji TEXT,
    meaning_en TEXT NOT NULL,
    meaning_ru TEXT NOT NULL,
    explanation_en TEXT NOT NULL,
    explanation_ru TEXT NOT NULL,
    notes_en TEXT,
    notes_ru TEXT,
    jlpt_level TEXT CHECK (jlpt_level IN ('N1', 'N2', 'N3', 'N4', 'N5')),
    category_id INTEGER,
    formality TEXT NOT NULL DEFAULT 'neutral'
        CHECK (formality IN ('very_casual', 'casual', 'neutral', 'polite', 'formal')),
    register_note_en TEXT,
    register_note_ru TEXT,
    learning_priority INTEGER,
    is_core INTEGER NOT NULL DEFAULT 0 CHECK (is_core IN (0, 1)),
    content_tier TEXT NOT NULL DEFAULT 'free' CHECK (content_tier IN ('free', 'premium')),
    publication_status TEXT NOT NULL DEFAULT 'draft'
        CHECK (publication_status IN ('draft', 'published', 'archived')),
    editorial_review_status TEXT NOT NULL DEFAULT 'ai_drafted'
        CHECK (editorial_review_status IN ('ai_drafted', 'editorially_reviewed', 'native_reviewed')),
    reviewed_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES grammar_categories(id) ON DELETE SET NULL
);

CREATE TABLE grammar_pattern_tags (
    grammar_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (grammar_id, tag_id),
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES grammar_tags(id) ON DELETE CASCADE
);

CREATE TABLE grammar_forms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    form_key TEXT NOT NULL UNIQUE,
    grammar_id INTEGER NOT NULL,
    formality TEXT NOT NULL DEFAULT 'casual'
        CHECK (formality IN ('very_casual', 'casual', 'neutral', 'polite', 'formal')),
    structure TEXT NOT NULL,               -- surface shape, e.g. 〜かもしれません
    attaches_to_en TEXT,                   -- what precedes the form
    attaches_to_ru TEXT,
    rule_en TEXT NOT NULL,                 -- how the form is built
    rule_ru TEXT NOT NULL,
    note_en TEXT,
    note_ru TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    UNIQUE (grammar_id, sort_order)
);

CREATE TABLE grammar_senses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sense_key TEXT NOT NULL UNIQUE,
    grammar_id INTEGER NOT NULL,
    meaning_en TEXT NOT NULL,
    meaning_ru TEXT NOT NULL,
    nuance_en TEXT,
    nuance_ru TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    UNIQUE (grammar_id, sort_order)
);

CREATE TABLE grammar_examples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content_key TEXT NOT NULL UNIQUE,
    grammar_id INTEGER NOT NULL,
    form_id INTEGER,                       -- the form this example illustrates (several examples per form allowed)
    sense_id INTEGER,                      -- optional: the sense this example illustrates
    japanese TEXT NOT NULL,
    furigana TEXT,
    translation_en TEXT NOT NULL,
    translation_ru TEXT NOT NULL,
    formality TEXT NOT NULL DEFAULT 'neutral'
        CHECK (formality IN ('very_casual', 'casual', 'neutral', 'polite', 'formal')),
    context_note_en TEXT,
    context_note_ru TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    content_tier TEXT NOT NULL DEFAULT 'free' CHECK (content_tier IN ('free', 'premium')),
    editorial_review_status TEXT NOT NULL DEFAULT 'ai_drafted'
        CHECK (editorial_review_status IN ('ai_drafted', 'editorially_reviewed', 'native_reviewed')),
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    FOREIGN KEY (form_id) REFERENCES grammar_forms(id) ON DELETE SET NULL,
    FOREIGN KEY (sense_id) REFERENCES grammar_senses(id) ON DELETE SET NULL,
    UNIQUE (grammar_id, sort_order)
);

-- Symmetric: one row per unordered pair, stored with the lower id first.
CREATE TABLE grammar_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    grammar_id INTEGER NOT NULL,
    related_grammar_id INTEGER NOT NULL,
    relation_type TEXT NOT NULL DEFAULT 'related' CHECK (relation_type IN ('contrast', 'related')),
    note_en TEXT NOT NULL,
    note_ru TEXT NOT NULL,
    CHECK (grammar_id < related_grammar_id),
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    FOREIGN KEY (related_grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    UNIQUE (grammar_id, related_grammar_id, relation_type)
);

-- A question belongs to exactly one subject: a grammar pattern or a kanji (kanji quizzes are not authored yet).
CREATE TABLE quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content_key TEXT NOT NULL UNIQUE,
    grammar_id INTEGER,
    kanji_id INTEGER,
    question_type TEXT NOT NULL DEFAULT 'multiple_choice'
        CHECK (question_type IN ('multiple_choice', 'multi_select')),
    prompt_en TEXT NOT NULL,
    prompt_ru TEXT NOT NULL,
    prompt_ja TEXT,
    explanation_en TEXT,
    explanation_ru TEXT,
    difficulty TEXT NOT NULL DEFAULT 'beginner'
        CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    content_tier TEXT NOT NULL DEFAULT 'free' CHECK (content_tier IN ('free', 'premium')),
    publication_status TEXT NOT NULL DEFAULT 'draft'
        CHECK (publication_status IN ('draft', 'published', 'archived')),
    editorial_review_status TEXT NOT NULL DEFAULT 'ai_drafted'
        CHECK (editorial_review_status IN ('ai_drafted', 'editorially_reviewed', 'native_reviewed')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((grammar_id IS NOT NULL) + (kanji_id IS NOT NULL) = 1),
    FOREIGN KEY (grammar_id) REFERENCES grammar_patterns(id) ON DELETE CASCADE,
    FOREIGN KEY (kanji_id) REFERENCES kanji(id) ON DELETE CASCADE
);

CREATE TABLE quiz_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    option_key TEXT NOT NULL UNIQUE,
    question_id INTEGER NOT NULL,
    option_text TEXT NOT NULL,
    is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    explanation_en TEXT,
    explanation_ru TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE,
    UNIQUE (question_id, sort_order)
);

CREATE TABLE content_provenance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content_type TEXT NOT NULL CHECK (content_type IN (
        'kanji_dataset',
        'grammar_dataset',
        'grammar_category',
        'grammar_tag',
        'grammar_pattern',
        'grammar_sense',
        'grammar_form',
        'grammar_relation',
        'grammar_example',
        'quiz_question',
        'quiz_option',
        'learning_path'
    )),
    content_key TEXT NOT NULL,
    source_key TEXT NOT NULL,
    relationship TEXT NOT NULL CHECK (relationship IN (
        'original',
        'derived_from',
        'adapted_from',
        'reviewed_against',
        'reference_consulted',
        'example_from',
        'data_import'
    )),
    source_record_ref TEXT,
    modification_note TEXT,
    attribution_text TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_key) REFERENCES content_sources(source_key) ON DELETE RESTRICT,
    UNIQUE (content_type, content_key, source_key, relationship)
);

-- ---------------------------------------------------------------------------
-- 4. Data: patterns
-- ---------------------------------------------------------------------------
INSERT INTO grammar_patterns (
    id, slug, pattern, reading, romaji, meaning_en, meaning_ru, explanation_en, explanation_ru,
    notes_en, notes_ru, jlpt_level, category_id, formality, register_note_en, register_note_ru,
    learning_priority, is_core, content_tier, publication_status, editorial_review_status,
    reviewed_at, created_at, updated_at
)
SELECT
    p.id, p.slug, p.pattern,
    CASE WHEN p.reading = p.pattern THEN NULL ELSE p.reading END,
    p.romaji, p.meaning_en, p.meaning_ru, p.explanation_en, p.explanation_ru,
    p.notes_en, p.notes_ru, p.jlpt_level, p.category_id,
    CASE WHEN json_extract(p.register, '$[0]') IN ('very_casual', 'casual', 'neutral', 'polite', 'formal')
         THEN json_extract(p.register, '$[0]') ELSE 'neutral' END,
    -- register_note: keep the old label when it says more than formality + tags express;
    -- otherwise, for patterns without a distinct polite form, keep the old polite remark.
    CASE WHEN lbl.keep = 1 THEN p.register_label_en
         WHEN ps.slug IS NULL THEN p.formation_polite_en END,
    CASE WHEN lbl.keep = 1 THEN p.register_label_ru
         WHEN ps.slug IS NULL THEN p.formation_polite_ru END,
    p.learning_priority, p.is_core, p.content_tier, p.publication_status, p.editorial_review_status,
    p.reviewed_at, p.created_at, p.updated_at
FROM _bak_grammar_patterns p
LEFT JOIN _mig_polite_structure ps ON ps.slug = p.slug
JOIN (
    SELECT id,
           CASE WHEN register_label_en IN (
               'Neutral', 'Casual', 'Polite', 'Very casual',
               'Neutral; conversational', 'Neutral; common in conversation', 'Casual; conversational'
           ) THEN 0 ELSE 1 END AS keep
    FROM _bak_grammar_patterns
) lbl ON lbl.id = p.id;

-- Patterns that have BOTH an informative label and a "no polite form" remark: append the remark.
UPDATE grammar_patterns
SET register_note_en = register_note_en || '. ' || (SELECT b.formation_polite_en FROM _bak_grammar_patterns b WHERE b.id = grammar_patterns.id),
    register_note_ru = register_note_ru || '. ' || (SELECT b.formation_polite_ru FROM _bak_grammar_patterns b WHERE b.id = grammar_patterns.id)
WHERE slug NOT IN (SELECT slug FROM _mig_polite_structure)
  AND id IN (SELECT id FROM _bak_grammar_patterns
             WHERE register_label_en NOT IN (
               'Neutral', 'Casual', 'Polite', 'Very casual',
               'Neutral; conversational', 'Neutral; common in conversation', 'Casual; conversational'));

-- ---------------------------------------------------------------------------
-- 5. Data: tags
-- ---------------------------------------------------------------------------
INSERT INTO grammar_tags (slug, label_en, label_ru, sort_order)
SELECT json_extract(j.value, '$.slug'),
       MIN(json_extract(j.value, '$.label_en')),
       MIN(json_extract(j.value, '$.label_ru')),
       MIN(p.id) * 100 + MIN(CAST(j.key AS INTEGER))
FROM _bak_grammar_patterns p, json_each(p.tag_labels_json) j
GROUP BY json_extract(j.value, '$.slug')
ORDER BY MIN(p.id), MIN(CAST(j.key AS INTEGER));

-- Register traits that are not formality levels become tags (conversational reuses the existing tag).
INSERT INTO grammar_tags (slug, label_en, label_ru, sort_order)
SELECT 'colloquial', 'Colloquial', 'Разговорное', 9000
WHERE EXISTS (SELECT 1 FROM _bak_grammar_patterns p, json_each(p.register) r WHERE r.value = 'colloquial');
INSERT INTO grammar_tags (slug, label_en, label_ru, sort_order)
SELECT 'reflective', 'Reflective', 'Размышление вслух', 9010
WHERE EXISTS (SELECT 1 FROM _bak_grammar_patterns p, json_each(p.register) r WHERE r.value = 'reflective');

INSERT INTO grammar_pattern_tags (grammar_id, tag_id, sort_order)
SELECT p.id, t.id, CAST(j.key AS INTEGER)
FROM _bak_grammar_patterns p, json_each(p.tags_json) j
JOIN grammar_tags t ON t.slug = j.value;

INSERT OR IGNORE INTO grammar_pattern_tags (grammar_id, tag_id, sort_order)
SELECT p.id, t.id, 100 + CAST(r.key AS INTEGER)
FROM _bak_grammar_patterns p, json_each(p.register) r
JOIN grammar_tags t ON t.slug = CASE r.value
    WHEN 'conversational' THEN 'conversation'
    WHEN 'colloquial' THEN 'colloquial'
    WHEN 'reflective' THEN 'reflective'
    END;

-- ---------------------------------------------------------------------------
-- 6. Data: forms (from connections + polite text), senses
-- ---------------------------------------------------------------------------
INSERT INTO grammar_forms (
    form_key, grammar_id, formality, structure, attaches_to_en, attaches_to_ru,
    rule_en, rule_ru, note_en, note_ru, sort_order
)
SELECT
    replace(c.connection_key, '-connection-', '-form-'),   -- keeps the historical key prefix (e.g. naide-form-1)
    c.grammar_id,
    'casual',
    c.result_pattern,
    c.preceding_form_en,
    c.preceding_form_ru,
    CASE WHEN n.cnt = 1 THEN p.formation_casual_en ELSE c.rule_en END,
    CASE WHEN n.cnt = 1 THEN p.formation_casual_ru ELSE c.rule_ru END,
    CASE WHEN n.cnt = 1 AND c.rule_en <> c.preceding_form_en AND c.rule_en <> p.formation_casual_en
         THEN c.rule_en END,
    CASE WHEN n.cnt = 1 AND c.rule_en <> c.preceding_form_en AND c.rule_en <> p.formation_casual_en
         THEN c.rule_ru END,
    c.sort_order
FROM _bak_grammar_connections c
JOIN _bak_grammar_patterns p ON p.id = c.grammar_id
JOIN (SELECT grammar_id, COUNT(*) AS cnt FROM _bak_grammar_connections GROUP BY grammar_id) n
  ON n.grammar_id = c.grammar_id;

INSERT INTO grammar_forms (
    form_key, grammar_id, formality, structure, attaches_to_en, attaches_to_ru,
    rule_en, rule_ru, note_en, note_ru, sort_order
)
SELECT
    (SELECT replace(k.connection_key, '-connection-1', '') FROM _bak_grammar_connections k
      WHERE k.grammar_id = p.id AND k.sort_order = 1) || '-form-' || (m.max_sort + 1),
    p.id,
    'polite',
    s.structure,
    NULL, NULL,
    p.formation_polite_en,
    p.formation_polite_ru,
    NULL, NULL,
    m.max_sort + 1
FROM _bak_grammar_patterns p
JOIN _mig_polite_structure s ON s.slug = p.slug
JOIN (SELECT grammar_id, MAX(sort_order) AS max_sort FROM _bak_grammar_connections GROUP BY grammar_id) m
  ON m.grammar_id = p.id;

INSERT INTO grammar_senses (id, sense_key, grammar_id, meaning_en, meaning_ru, nuance_en, nuance_ru, sort_order)
SELECT id, sense_key, grammar_id, meaning_en, meaning_ru, nuance_en, nuance_ru, sort_order
FROM _bak_grammar_senses;

-- ---------------------------------------------------------------------------
-- 7. Data: examples (linked to forms)
-- ---------------------------------------------------------------------------
INSERT INTO grammar_examples (
    id, content_key, grammar_id, form_id, sense_id, japanese, furigana, translation_en, translation_ru,
    formality, context_note_en, context_note_ru, sort_order, content_tier, editorial_review_status
)
SELECT
    e.id, e.content_key, e.grammar_id,
    -- default: the pattern's first form; polite examples go to the polite form when one exists
    COALESCE(
        CASE WHEN e.register = 'polite' THEN
            (SELECT f.id FROM grammar_forms f WHERE f.grammar_id = e.grammar_id AND f.formality = 'polite'
             ORDER BY f.sort_order LIMIT 1) END,
        (SELECT f.id FROM grammar_forms f WHERE f.grammar_id = e.grammar_id ORDER BY f.sort_order LIMIT 1)
    ),
    NULL,
    e.japanese, e.furigana, e.translation_en, e.translation_ru,
    COALESCE(e.register, 'neutral'),
    e.context_note_en, e.context_note_ru, e.sort_order, e.content_tier, e.editorial_review_status
FROM _bak_grammar_examples e;

-- Manual mapping: "Vてほしいです" illustrates the Vてほしい form, not the generic polite form.
UPDATE grammar_examples
SET form_id = (SELECT id FROM grammar_forms WHERE form_key = 'hoshii-want-form-2')
WHERE content_key = 'hoshii-want-example-2';

-- ---------------------------------------------------------------------------
-- 8. Data: relations (canonical order), quiz
-- ---------------------------------------------------------------------------
INSERT INTO grammar_relations (id, grammar_id, related_grammar_id, relation_type, note_en, note_ru)
SELECT id,
       MIN(grammar_id, related_grammar_id),
       MAX(grammar_id, related_grammar_id),
       relation_type, note_en, note_ru
FROM _bak_grammar_relations;

INSERT INTO quiz_questions (
    id, content_key, grammar_id, kanji_id, question_type, prompt_en, prompt_ru, prompt_ja,
    explanation_en, explanation_ru, difficulty, content_tier, publication_status,
    editorial_review_status, created_at
)
SELECT id, content_key, grammar_id, NULL, question_type, prompt_en, prompt_ru, prompt_ja,
       explanation_en, explanation_ru, difficulty, content_tier, publication_status,
       editorial_review_status, created_at
FROM _bak_quiz_questions;

INSERT INTO quiz_options (id, option_key, question_id, option_text, is_correct, explanation_en, explanation_ru, sort_order)
SELECT id, option_key, question_id, COALESCE(option_text_ja, option_text), is_correct,
       explanation_en, explanation_ru, sort_order
FROM _bak_quiz_options;

-- ---------------------------------------------------------------------------
-- 9. Data: provenance (connections become forms; relation keys use canonical direction)
-- ---------------------------------------------------------------------------
CREATE TABLE _mig_relation_key (old_key TEXT PRIMARY KEY, new_key TEXT NOT NULL);
INSERT INTO _mig_relation_key (old_key, new_key)
SELECT pa.slug || '->' || pb.slug || ':' || r.relation_type,
       CASE WHEN r.grammar_id < r.related_grammar_id THEN pa.slug || '->' || pb.slug
            ELSE pb.slug || '->' || pa.slug END || ':' || r.relation_type
FROM _bak_grammar_relations r
JOIN _bak_grammar_patterns pa ON pa.id = r.grammar_id
JOIN _bak_grammar_patterns pb ON pb.id = r.related_grammar_id;

INSERT INTO content_provenance (
    id, content_type, content_key, source_key, relationship, source_record_ref,
    modification_note, attribution_text, created_at
)
SELECT
    cp.id,
    CASE cp.content_type WHEN 'grammar_connection' THEN 'grammar_form' ELSE cp.content_type END,
    CASE cp.content_type
        WHEN 'grammar_connection' THEN replace(cp.content_key, '-connection-', '-form-')
        WHEN 'grammar_relation' THEN COALESCE((SELECT new_key FROM _mig_relation_key WHERE old_key = cp.content_key), cp.content_key)
        ELSE cp.content_key END,
    cp.source_key, cp.relationship, cp.source_record_ref, cp.modification_note, cp.attribution_text, cp.created_at
FROM _bak_content_provenance cp;

-- Provenance for the new polite forms and for tags
INSERT INTO content_provenance (content_type, content_key, source_key, relationship, modification_note, attribution_text)
SELECT 'grammar_form', f.form_key, 'kanotoba-editorial-v2', 'original',
       'Original bilingual connection rule written for Kanotoba.', 'Original Kanotoba editorial content.'
FROM grammar_forms f
WHERE EXISTS (SELECT 1 FROM content_sources WHERE source_key = 'kanotoba-editorial-v2')
  AND NOT EXISTS (
    SELECT 1 FROM content_provenance cp
    WHERE cp.content_type = 'grammar_form' AND cp.content_key = f.form_key
      AND cp.source_key = 'kanotoba-editorial-v2' AND cp.relationship = 'original'
);

INSERT INTO content_provenance (content_type, content_key, source_key, relationship, modification_note, attribution_text)
SELECT 'grammar_tag', t.slug, 'kanotoba-editorial-v2', 'original',
       'Tag label written for Kanotoba.', 'Original Kanotoba editorial content.'
FROM grammar_tags t
WHERE EXISTS (SELECT 1 FROM content_sources WHERE source_key = 'kanotoba-editorial-v2');

-- ---------------------------------------------------------------------------
-- 10. Restore user rows that were cascaded away (normally none yet)
-- ---------------------------------------------------------------------------
INSERT INTO user_grammar_progress SELECT * FROM _bak_user_grammar_progress;
INSERT INTO user_quiz_attempts    SELECT * FROM _bak_user_quiz_attempts;

-- ---------------------------------------------------------------------------
-- 11. Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_grammar_patterns_category ON grammar_patterns(category_id);
CREATE INDEX idx_grammar_patterns_jlpt ON grammar_patterns(jlpt_level);
CREATE INDEX idx_grammar_patterns_publication
    ON grammar_patterns(publication_status, content_tier, learning_priority);
CREATE INDEX idx_grammar_patterns_editorial_status
    ON grammar_patterns(editorial_review_status, publication_status);
CREATE INDEX idx_grammar_pattern_tags_tag ON grammar_pattern_tags(tag_id, grammar_id);
CREATE INDEX idx_grammar_forms_grammar ON grammar_forms(grammar_id, sort_order);
CREATE INDEX idx_grammar_senses_grammar ON grammar_senses(grammar_id, sort_order);
CREATE INDEX idx_grammar_examples_grammar ON grammar_examples(grammar_id, sort_order);
CREATE INDEX idx_grammar_examples_form ON grammar_examples(form_id);
CREATE INDEX idx_grammar_relations_related ON grammar_relations(related_grammar_id);
CREATE INDEX idx_quiz_questions_grammar ON quiz_questions(grammar_id);
CREATE INDEX idx_quiz_questions_kanji ON quiz_questions(kanji_id);
CREATE INDEX idx_quiz_questions_publication
    ON quiz_questions(publication_status, content_tier);
CREATE INDEX idx_quiz_questions_editorial_status
    ON quiz_questions(editorial_review_status, publication_status);
CREATE INDEX idx_content_provenance_content ON content_provenance(content_type, content_key);
CREATE INDEX idx_content_provenance_source ON content_provenance(source_key);

-- ---------------------------------------------------------------------------
-- 12. Safety net: abort (and roll back) if anything was lost
-- ---------------------------------------------------------------------------
CREATE TABLE _migration_assert (ok INTEGER NOT NULL CHECK (ok = 1));
INSERT INTO _migration_assert (ok)
SELECT CASE WHEN
        (SELECT COUNT(*) FROM grammar_patterns)  = (SELECT COUNT(*) FROM _bak_grammar_patterns)
    AND (SELECT COUNT(*) FROM grammar_examples)  = (SELECT COUNT(*) FROM _bak_grammar_examples)
    AND (SELECT COUNT(*) FROM grammar_senses)    = (SELECT COUNT(*) FROM _bak_grammar_senses)
    AND (SELECT COUNT(*) FROM grammar_relations) = (SELECT COUNT(*) FROM _bak_grammar_relations)
    AND (SELECT COUNT(*) FROM quiz_questions)    = (SELECT COUNT(*) FROM _bak_quiz_questions)
    AND (SELECT COUNT(*) FROM quiz_options)      = (SELECT COUNT(*) FROM _bak_quiz_options)
    AND (SELECT COUNT(*) FROM user_grammar_progress) = (SELECT COUNT(*) FROM _bak_user_grammar_progress)
    AND (SELECT COUNT(*) FROM user_quiz_attempts)    = (SELECT COUNT(*) FROM _bak_user_quiz_attempts)
    AND (SELECT COUNT(*) FROM grammar_forms) >= (SELECT COUNT(*) FROM _bak_grammar_connections)
    AND (SELECT COUNT(*) FROM grammar_examples WHERE form_id IS NULL) = 0
    AND (SELECT COUNT(*) FROM content_provenance) >= (SELECT COUNT(*) FROM _bak_content_provenance)
    THEN 1 ELSE 0 END;

-- ---------------------------------------------------------------------------
-- 13. Cleanup
-- ---------------------------------------------------------------------------
DROP TABLE _migration_assert;
DROP TABLE _mig_relation_key;
DROP TABLE _mig_polite_structure;
DROP TABLE _bak_user_quiz_attempts;
DROP TABLE _bak_user_grammar_progress;
DROP TABLE _bak_content_provenance;
DROP TABLE _bak_quiz_options;
DROP TABLE _bak_quiz_questions;
DROP TABLE _bak_grammar_connections;
DROP TABLE _bak_grammar_senses;
DROP TABLE _bak_grammar_relations;
DROP TABLE _bak_grammar_examples;
DROP TABLE _bak_grammar_patterns;
