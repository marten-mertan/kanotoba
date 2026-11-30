-- 0006_product_tables.sql
--
--  * subscription_plans: bilingual names replace display_name; new `tier` links a plan to
--    content_tier ('free' | 'premium'), so access is "content_tier <= plan tier".
--  * features: one dictionary row per feature (bilingual labels); plan_features only links plan -> feature.
--  * plan_features: drops label_*, description_*, configuration_json (always {"enabled":true}).
--  * user_feature_overrides: feature_key becomes a real foreign key.
--  * learning_paths: legacy title/description are folded into the bilingual columns.
--
-- None of these tables has a child that would cascade-delete data on rebuild, except learning_paths /
-- subscription_plans, which are therefore altered in place.

PRAGMA defer_foreign_keys = TRUE;

-- ---------------------------------------------------------------------------
-- subscription_plans (in place)
-- ---------------------------------------------------------------------------
ALTER TABLE subscription_plans
    ADD COLUMN tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'premium'));

UPDATE subscription_plans SET tier = 'premium' WHERE plan_code LIKE 'premium%';

-- Product names: EN keeps the existing name; RU adds the billing period in Russian.
UPDATE subscription_plans SET
    display_name_en = COALESCE(display_name_en, display_name),
    display_name_ru = COALESCE(display_name_ru, CASE plan_code
        WHEN 'premium_monthly' THEN 'Kanotoba Premium — месяц'
        WHEN 'premium_yearly'  THEN 'Kanotoba Premium — год'
        ELSE display_name END);

ALTER TABLE subscription_plans DROP COLUMN display_name;

-- ---------------------------------------------------------------------------
-- features dictionary
-- ---------------------------------------------------------------------------
CREATE TABLE features (
    feature_key TEXT PRIMARY KEY,
    label_en TEXT NOT NULL,
    label_ru TEXT NOT NULL,
    description_en TEXT,
    description_ru TEXT
);

INSERT INTO features (feature_key, label_en, label_ru) VALUES
    ('kanji_lookup',       'Kanji lookup',                       'Поиск кандзи'),
    ('core_grammar',       'Core grammar',                       'Основная грамматика'),
    ('basic_quiz',         'Basic quizzes',                      'Базовые тесты'),
    ('local_progress',     'Progress on this device',            'Прогресс на этом устройстве'),
    ('advanced_srs',       'Advanced spaced repetition',         'Расширенное интервальное повторение'),
    ('cloud_sync',         'Cloud sync',                         'Облачная синхронизация'),
    ('ai_tutor',           'AI tutor',                           'ИИ-репетитор'),
    ('advanced_analytics', 'Advanced analytics',                 'Расширенная аналитика'),
    ('learning_paths',     'Learning paths',                     'Учебные маршруты');

-- ---------------------------------------------------------------------------
-- plan_features (rebuild; nothing references it)
-- ---------------------------------------------------------------------------
CREATE TABLE plan_features_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_code TEXT NOT NULL,
    feature_key TEXT NOT NULL,
    feature_limit INTEGER,
    FOREIGN KEY (plan_code) REFERENCES subscription_plans(plan_code) ON DELETE CASCADE,
    FOREIGN KEY (feature_key) REFERENCES features(feature_key) ON DELETE RESTRICT,
    UNIQUE (plan_code, feature_key)
);
INSERT INTO plan_features_new (id, plan_code, feature_key, feature_limit)
SELECT id, plan_code, feature_key, feature_limit FROM plan_features;
DROP TABLE plan_features;
ALTER TABLE plan_features_new RENAME TO plan_features;

-- ---------------------------------------------------------------------------
-- user_feature_overrides (rebuild; nothing references it)
-- ---------------------------------------------------------------------------
CREATE TABLE user_feature_overrides_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    feature_key TEXT NOT NULL,
    effect TEXT NOT NULL CHECK (effect IN ('allow', 'deny')),
    starts_at TEXT,
    ends_at TEXT,
    reason TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (feature_key) REFERENCES features(feature_key) ON DELETE CASCADE
);
INSERT INTO user_feature_overrides_new (id, user_id, feature_key, effect, starts_at, ends_at, reason, created_at)
SELECT id, user_id, feature_key, effect, starts_at, ends_at, reason, created_at FROM user_feature_overrides;
DROP TABLE user_feature_overrides;
ALTER TABLE user_feature_overrides_new RENAME TO user_feature_overrides;
CREATE INDEX idx_user_feature_overrides_user ON user_feature_overrides(user_id, feature_key);

-- ---------------------------------------------------------------------------
-- learning_paths (in place)
-- ---------------------------------------------------------------------------
UPDATE learning_paths SET
    title_en = COALESCE(title_en, title),
    title_ru = COALESCE(title_ru, title),
    description_en = COALESCE(description_en, description),
    description_ru = COALESCE(description_ru, description);

ALTER TABLE learning_paths DROP COLUMN title;
ALTER TABLE learning_paths DROP COLUMN description;
