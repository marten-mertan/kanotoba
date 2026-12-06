import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useApi } from '~/composables/useApi'
import type { CatalogRequest } from '~/types/catalog'
import type { Pagination } from '~/types/general'
import type {
  GrammarCollectionResponse,
  GrammarFacetsResponse,
  GrammarFilterSpecsResponse,
  GrammarItemData,
} from '~/types/grammar'
import type { Status } from '~/types/store'
import { API_ENDPOINTS } from '~/utils/api-endpoints'
import { withCatalogQuery, withFiltersQuery } from '~/utils/catalog-query'
import { serializeGrammarFilters } from '~/utils/grammar-filters'

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export const useGrammarStore = defineStore('grammar', () => {
  const api = useApi()

  const items = ref<GrammarItemData[]>([])
  const pagination = ref<Pagination | null>(null)
  const previewMode = ref(false)

  const specs = ref<GrammarFilterSpecsResponse | null>(null)
  const specsStatus = ref<Status>('idle')
  const specsError = ref<string | null>(null)

  const facets = ref<GrammarFacetsResponse | null>(null)
  const facetsStatus = ref<Status>('idle')
  const facetsError = ref<string | null>(null)
  const facetsFiltersKey = ref<string | null>(null)

  const status = ref<Status>('idle')
  const error = ref<string | null>(null)

  let itemsRequestId = 0
  let specsRequestId = 0
  let facetsRequestId = 0
  let inFlightFacetsKey: string | null = null
  let facetsAbortController: AbortController | null = null

  function reset(): void {
    itemsRequestId++
    specsRequestId++
    facetsRequestId++
    facetsAbortController?.abort()
    facetsAbortController = null

    items.value = []
    pagination.value = null
    previewMode.value = false

    specs.value = null
    specsStatus.value = 'idle'
    specsError.value = null

    facets.value = null
    facetsStatus.value = 'idle'
    facetsError.value = null
    facetsFiltersKey.value = null
    inFlightFacetsKey = null

    status.value = 'idle'
    error.value = null
  }

  async function fetchPage(query: CatalogRequest): Promise<void> {
    const currentRequestId = ++itemsRequestId

    status.value = 'loading'
    error.value = null

    try {
      const endpoint = withCatalogQuery(API_ENDPOINTS.grammar, query)
      const payload = await api.get<GrammarCollectionResponse>(endpoint)

      if (currentRequestId !== itemsRequestId) return

      items.value = payload.items
      pagination.value = payload.pagination
      previewMode.value = payload.previewMode ?? false
      status.value = 'success'
    }
    catch (requestError) {
      if (currentRequestId !== itemsRequestId) return

      status.value = 'error'
      error.value = getErrorMessage(requestError, 'Cannot load grammar from API.')
    }
  }

  async function fetchSpecs(force = false): Promise<void> {
    if (!force && (specsStatus.value === 'loading' || specsStatus.value === 'success')) {
      return
    }

    const currentRequestId = ++specsRequestId
    specsStatus.value = 'loading'
    specsError.value = null

    try {
      const payload = await api.get<GrammarFilterSpecsResponse>(API_ENDPOINTS.grammarSpecs)

      if (currentRequestId !== specsRequestId) return

      specs.value = payload
      specsStatus.value = 'success'
    }
    catch (requestError) {
      if (currentRequestId !== specsRequestId) return

      specsStatus.value = 'error'
      specsError.value = getErrorMessage(requestError, 'Cannot load grammar filter specifications.')
    }
  }

  async function fetchFacets(filters: Record<string, string>, force = false): Promise<void> {
    const filtersKey = serializeGrammarFilters(filters)

    // Reuse the last successful facet set if the user returns to that filter
    // combination while a different facet request is still in flight.
    if (!force && facets.value && facetsFiltersKey.value === filtersKey) {
      if (facetsStatus.value === 'loading') {
        facetsRequestId++
        facetsAbortController?.abort()
        facetsAbortController = null
        inFlightFacetsKey = null
      }

      facetsStatus.value = 'success'
      facetsError.value = null
      return
    }

    if (!force && facetsStatus.value === 'loading' && inFlightFacetsKey === filtersKey) {
      return
    }

    const currentRequestId = ++facetsRequestId
    facetsAbortController?.abort()

    const abortController = new AbortController()
    facetsAbortController = abortController
    inFlightFacetsKey = filtersKey
    facetsStatus.value = 'loading'
    facetsError.value = null

    try {
      const endpoint = withFiltersQuery(API_ENDPOINTS.grammarFacets, filters)
      const payload = await api.get<GrammarFacetsResponse>(endpoint, {
        signal: abortController.signal,
      })

      if (currentRequestId !== facetsRequestId) return

      facets.value = payload
      facetsFiltersKey.value = filtersKey
      facetsStatus.value = 'success'
    }
    catch (requestError) {
      if (currentRequestId !== facetsRequestId || abortController.signal.aborted) return

      facetsStatus.value = 'error'
      facetsError.value = getErrorMessage(requestError, 'Cannot load grammar facets.')
    }
    finally {
      if (currentRequestId === facetsRequestId) {
        inFlightFacetsKey = null
        facetsAbortController = null
      }
    }
  }

  return {
    items,
    pagination,
    previewMode,
    specs,
    specsStatus,
    specsError,
    facets,
    facetsStatus,
    facetsError,
    facetsFiltersKey,
    status,
    error,
    fetchPage,
    fetchSpecs,
    fetchFacets,
    reset,
  }
})
