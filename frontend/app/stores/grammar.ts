import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useApi } from '~/composables/useApi'
import { API_ENDPOINTS } from '~/utils/api-endpoints'
import { withCatalogQuery } from '~/utils/catalog-query'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Cannot load grammar from API.'
}

export const useGrammarStore = defineStore('grammar', () => {
  const api = useApi()

  const items = ref<GrammarItemData[]>([])
  const pagination = ref<Pagination | null>(null)
  const previewMode = ref(false)

  const status = ref<Status>('idle')
  const error = ref<string | null>(null)

  let requestId = 0

  function reset(): void {
    requestId++
    items.value = []
    pagination.value = null
    previewMode.value = false
    status.value = 'idle'
    error.value = null
  }

  async function fetchPage(query: CatalogRequest): Promise<void> {
    const currentRequestId = ++requestId

    status.value = 'loading'
    error.value = null

    try {
      const endpoint = withCatalogQuery(API_ENDPOINTS.grammar, query)
      const payload = await api.get<GrammarCollectionResponse>(endpoint)

      if (currentRequestId !== requestId) return

      items.value = payload.items
      pagination.value = payload.pagination
      previewMode.value = payload.previewMode ?? false
      status.value = 'success'
    }
    catch (requestError) {
      if (currentRequestId !== requestId) return

      status.value = 'error'
      error.value = getErrorMessage(requestError)
    }
  }

  return {
    items,
    pagination,
    previewMode,
    status,
    error,
    fetchPage,
    reset,
  }
})
