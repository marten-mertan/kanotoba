import type { CatalogRequest } from '~/types/catalog'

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
