import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useApi } from '~/composables/useApi'
import { API_ENDPOINTS } from '~/utils/api-endpoints'
import { withCatalogQuery } from '~/utils/catalog-query'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Cannot load kanji from API.'
}

export const useKanjiStore = defineStore('kanji', () => {
  const api = useApi()

  const items = ref<KanjiData[]>([])
  const pagination = ref<Pagination | null>(null)
  const status = ref<Status>('idle')
  const error = ref<string | null>(null)

  let requestId = 0

  function reset(): void {
    requestId++
    items.value = []
    pagination.value = null
    status.value = 'idle'
    error.value = null
  }

  async function fetchPage(query: CatalogRequest): Promise<void> {
    const currentRequestId = ++requestId

    status.value = 'loading'
    error.value = null

    try {
      const endpoint = withCatalogQuery(API_ENDPOINTS.kanji, query)
      const payload = await api.get<KanjiCollectionResponse>(endpoint)

      if (currentRequestId !== requestId) return

      items.value = payload.items
      pagination.value = payload.pagination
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
    status,
    error,
    fetchPage,
    reset,
  }
})
