import type { CatalogRequest } from '~/types/catalog'

/**
 * Builds a backend list URL from catalog state.
 * The browser-facing `page` parameter is converted to an API `offset`
 * by useCatalogQuery and is never sent to the Worker.
 */
export function withCatalogQuery(endpoint: string, query: CatalogRequest): string {
  const params = new URLSearchParams({
    limit: String(query.limit),
    offset: String(query.offset),
  })

  for (const [key, value] of Object.entries(query.filters)) {
    params.set(key, value)
  }

  return `${endpoint}?${params.toString()}`
}

/**
 * Builds a filter-only API URL. Facet requests deliberately do not include
 * page, limit or offset because counts describe the complete filtered set.
 */
export function withFiltersQuery(endpoint: string, filters: Record<string, string>): string {
  const params = new URLSearchParams()

  for (const key of Object.keys(filters).sort()) {
    const value = filters[key]?.trim()

    if (value) {
      params.set(key, value)
    }
  }

  const query = params.toString()
  return query ? `${endpoint}?${query}` : endpoint
}
