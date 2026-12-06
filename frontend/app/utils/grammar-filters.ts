import type { GrammarFilterKey, GrammarFilterSpecsResponse, GrammarFilterState } from '~/types/grammar'

export const GRAMMAR_FILTER_KEYS = [
  'q',
  'level',
  'category',
  'tag',
  'formality',
  'core',
] as const satisfies readonly GrammarFilterKey[]

export function serializeGrammarFilters(filters: Record<string, string> | GrammarFilterState): string {
  return JSON.stringify(
    Object.keys(filters)
      .sort()
      .map(key => [key, filters[key as GrammarFilterKey]]),
  )
}

/**
 * Normalize URL filters against the options currently exposed by the API.
 * Invalid dynamic values are removed instead of causing an empty catalog.
 */
export function normalizeGrammarFilterState(
  filters: Record<string, string>,
  specs: GrammarFilterSpecsResponse,
): GrammarFilterState {
  const normalized: GrammarFilterState = {}
  const query = filters.q?.trim().slice(0, 100)

  if (query) {
    normalized.q = query
  }

  const level = filters.level?.toUpperCase()
  if (level && specs.jlptLevels.includes(level as GrammarFilterSpecsResponse['jlptLevels'][number])) {
    normalized.level = level
  }

  if (filters.category && specs.categories.some(category => category.slug === filters.category)) {
    normalized.category = filters.category
  }

  if (filters.tag && specs.tags.some(tag => tag.slug === filters.tag)) {
    normalized.tag = filters.tag
  }

  const formality = filters.formality?.toLowerCase()
  if (formality && specs.formalities.includes(formality as GrammarFilterSpecsResponse['formalities'][number])) {
    normalized.formality = formality
  }

  const core = filters.core === '1'
    ? 'true'
    : filters.core === '0'
      ? 'false'
      : filters.core?.toLowerCase()

  if (core && specs.coreValues.some(value => String(value) === core)) {
    normalized.core = core
  }

  return normalized
}
