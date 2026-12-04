export type CatalogRequest = {
  limit: number
  offset: number
  filters: Record<string, string>
}

export type CatalogQueryValue = string | number | boolean | null

export type CatalogQueryUpdateOptions = {
  replace?: boolean
}
