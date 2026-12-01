import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useApi } from '~/composables/useApi'
import { API_ENDPOINTS } from '~/utils/api-endpoints'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Cannot load grammar pattern from API.'
}

export const useGrammarItemStore = defineStore('grammarItem', () => {
  const api = useApi()

  const item = ref<GrammarDetailData | null>(null)
  const status = ref<Status>('idle')
  const error = ref<string | null>(null)

  let activeGrammarId: string | null = null
  let requestId = 0

  function resetItem(): void {
    requestId++
    activeGrammarId = null

    item.value = null
    status.value = 'idle'
    error.value = null
  }

  async function fetchItem(grammarId: string, force = false): Promise<void> {
    if (!grammarId) {
      resetItem()
      return
    }

    const isSameGrammar = activeGrammarId === grammarId

    if (
      !force
      && isSameGrammar
      && (status.value === 'loading' || status.value === 'success')
    ) {
      return
    }

    const currentRequestId = ++requestId

    activeGrammarId = grammarId
    item.value = null
    status.value = 'loading'
    error.value = null

    try {
      if (!/^[1-9]\d*$/u.test(grammarId)) {
        throw new Error('Invalid grammar ID.')
      }

      const payload = await api.get<GrammarDetailData>(API_ENDPOINTS.grammarItem(grammarId))

      if (currentRequestId !== requestId) return

      item.value = payload
      status.value = 'success'
    }
    catch (requestError) {
      if (currentRequestId !== requestId) return

      item.value = null
      status.value = 'error'
      error.value = getErrorMessage(requestError)
    }
  }

  return {
    item,
    status,
    error,
    fetchItem,
    resetItem,
  }
})
