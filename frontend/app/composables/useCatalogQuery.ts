import { computed } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import type {
  CatalogQueryUpdateOptions,
  CatalogQueryValue,
  CatalogRequest,
} from '~/types/catalog'

type CatalogQueryOptions<TFilterKey extends string> = {
  pageSize: number
  filterKeys: readonly TFilterKey[]
}

function parsePage(value: unknown): number {
  if (typeof value !== 'string' || !/^[1-9]\d*$/u.test(value)) {
    return 1
  }

  const page = Number(value)

  return Number.isSafeInteger(page) ? page : 1
}

function normalizeFilterValue(value: CatalogQueryValue): string | null {
  if (value === null) {
    return null
  }

  const normalized = String(value).trim()

  return normalized.length > 0 ? normalized : null
}

function serializeQuery(query: Record<string, unknown>): string {
  return JSON.stringify(
    Object.keys(query)
      .sort()
      .map(key => [key, query[key]]),
  )
}

function omitQueryKey(query: LocationQueryRaw, key: string): LocationQueryRaw {
  return Object.fromEntries(
    Object.entries(query).filter(([currentKey]) => currentKey !== key),
  ) as LocationQueryRaw
}

/**
 * Shared URL state for list pages.
 * Vue Router is the source of truth; Pinia stores only the fetched data.
 */
export function useCatalogQuery<TFilterKey extends string>(
  options: CatalogQueryOptions<TFilterKey>,
) {
  const route = useRoute()
  const router = useRouter()

  const pageSize = Math.max(1, Math.trunc(options.pageSize))
  const page = computed(() => parsePage(route.query.page))

  const filters = computed<Record<string, string>>(() => {
    const result: Record<string, string> = {}

    for (const key of options.filterKeys) {
      const value = route.query[key]

      // Current Worker filters are scalar values. Repeated query parameters
      // are intentionally ignored until the API supports multi-value filters.
      if (typeof value !== 'string') {
        continue
      }

      const normalized = value.trim()

      if (normalized) {
        result[key] = normalized
      }
    }

    return result
  })

  const request = computed<CatalogRequest>(() => ({
    limit: pageSize,
    offset: (page.value - 1) * pageSize,
    filters: filters.value,
  }))

  const queryKey = computed(() => JSON.stringify({
    page: page.value,
    filters: filters.value,
  }))

  async function navigate(
    query: LocationQueryRaw,
    replace = false,
  ): Promise<void> {
    if (serializeQuery(query) === serializeQuery(route.query)) {
      return
    }

    const location = {
      path: route.path,
      query,
      hash: route.hash,
    }

    if (replace) {
      await router.replace(location)
      return
    }

    await router.push(location)
  }

  async function setPage(
    requestedPage: number,
    updateOptions: CatalogQueryUpdateOptions = {},
  ): Promise<void> {
    const nextPage = Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1
    const query: LocationQueryRaw = { ...route.query }

    if (nextPage === 1) {
      delete query.page
    }
    else {
      query.page = String(nextPage)
    }

    await navigate(query, updateOptions.replace)
  }

  async function setFilters(
    updates: Partial<Record<TFilterKey, CatalogQueryValue>>,
    updateOptions: CatalogQueryUpdateOptions = {},
  ): Promise<void> {
    let query: LocationQueryRaw = { ...route.query }
    let changed = false

    for (const key of Object.keys(updates) as TFilterKey[]) {
      if (!options.filterKeys.includes(key)) {
        continue
      }

      const rawCurrentValue = route.query[key]
      const nextValue = normalizeFilterValue(updates[key] ?? null)

      if (nextValue === null) {
        if (rawCurrentValue === undefined) {
          continue
        }

        query = omitQueryKey(query, key)
        changed = true
        continue
      }

      if (rawCurrentValue === nextValue) {
        continue
      }

      query[key] = nextValue
      changed = true
    }

    if (!changed) {
      return
    }

    // Any filter change invalidates the current page. Page 1 is represented
    // by the absence of the `page` query parameter.
    delete query.page

    await navigate(query, updateOptions.replace)
  }

  async function clearFilters(
    updateOptions: CatalogQueryUpdateOptions = {},
  ): Promise<void> {
    const updates = Object.fromEntries(
      options.filterKeys.map(key => [key, null]),
    ) as Partial<Record<TFilterKey, CatalogQueryValue>>

    await setFilters(updates, updateOptions)
  }

  /** Remove invalid and non-canonical page/filter values from the URL. */
  async function normalizeQueryInUrl(): Promise<void> {
    let query: LocationQueryRaw = { ...route.query }
    let changed = false
    const rawPage = route.query.page

    if (rawPage !== undefined) {
      const normalizedPage = parsePage(rawPage)
      const normalizedValue = normalizedPage > 1 ? String(normalizedPage) : null

      if (typeof rawPage !== 'string' || rawPage !== normalizedValue) {
        if (normalizedValue === null) {
          delete query.page
        }
        else {
          query.page = normalizedValue
        }
        changed = true
      }
    }

    for (const key of options.filterKeys) {
      const rawValue = route.query[key]

      if (rawValue === undefined) {
        continue
      }

      if (typeof rawValue !== 'string' || !rawValue.trim()) {
        query = omitQueryKey(query, key)
        changed = true
        continue
      }

      const normalizedValue = rawValue.trim()

      if (normalizedValue !== rawValue) {
        query[key] = normalizedValue
        changed = true
      }
    }

    if (changed) {
      await navigate(query, true)
    }
  }

  /**
   * Keep deep links valid when the result set shrinks after content changes
   * or filters are applied. Replace avoids adding a misleading history entry.
   */
  async function clampPage(totalPages: number): Promise<void> {
    const normalizedTotalPages = Number.isFinite(totalPages)
      ? Math.max(0, Math.trunc(totalPages))
      : 0
    const lastPage = Math.max(1, normalizedTotalPages)

    if (page.value > lastPage) {
      await setPage(lastPage, { replace: true })
    }
  }

  return {
    page,
    pageSize,
    filters,
    request,
    queryKey,
    setPage,
    setFilters,
    clearFilters,
    normalizeQueryInUrl,
    clampPage,
  }
}
