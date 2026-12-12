<script setup lang="ts">
import { computed, watch } from 'vue'
import { useKanjiStore } from '~/stores/kanji'

const KANJI_PAGE_SIZE = 24

useSeoMeta({
  title: 'Kanotoba / Kanji',
})

const kanjiStore = useKanjiStore()
const catalogQuery = useCatalogQuery({
  pageSize: KANJI_PAGE_SIZE,
  filterKeys: ['q', 'grade'] as const,
})
const { target: resultsStart, scrollToResults } = useCatalogScroll()

const pagination = computed(() => kanjiStore.pagination)
let catalogInitialized = false
let initialQueryKey: string | null = null

async function loadKanji(): Promise<void> {
  const requestKey = catalogQuery.queryKey.value
  const request = {
    ...catalogQuery.request.value,
    filters: { ...catalogQuery.request.value.filters },
  }

  await kanjiStore.fetchPage(request)

  // Ignore stale completions after a newer query has already taken over.
  if (catalogQuery.queryKey.value !== requestKey || kanjiStore.status !== 'success') {
    return
  }

  await catalogQuery.clampPage(kanjiStore.pagination?.totalPages ?? 0)
}

function handlePageChange(page: number): void {
  const previousPage = catalogQuery.page.value

  void catalogQuery.setPage(page).then(async () => {
    if (catalogQuery.page.value !== previousPage) {
      await scrollToResults()
    }
  })
}

watch(catalogQuery.queryKey, (nextQueryKey) => {
  if (!catalogInitialized && (initialQueryKey === null || nextQueryKey === initialQueryKey)) {
    return
  }

  void loadKanji()
})

onMounted(async () => {
  await catalogQuery.normalizeQueryInUrl()
  initialQueryKey = catalogQuery.queryKey.value
  await loadKanji()

  catalogInitialized = true
})
</script>

<template>
  <UiContainer
    tag="section"
    :class="$style.ContentPage"
  >
    <header
      ref="resultsStart"
      :class="$style.header"
    >
      <h1 :class="$style.title">
        Kanji
      </h1>

      <UiTag
        v-if="pagination && pagination.total > 0"
        size="small"
      >
        {{ pagination.total }}
      </UiTag>
    </header>

    <LayoutLoader
      :status="kanjiStore.status"
      :is-empty="kanjiStore.items.length === 0"
      loading-message="Loading kanji"
      @retry="loadKanji"
    >
      <template #loading>
        <KanjiListSkeleton
          :class="$style.list"
          :count="KANJI_PAGE_SIZE"
        />
      </template>

      <template #empty>
        <p>No kanji found.</p>
      </template>

      <template #error="{ hasContent, retry }">
        <p>
          {{ hasContent ? 'Could not update kanji. Showing the previous results.' : 'Could not load kanji.' }}
        </p>
        <UiButton
          tag="button"
          type="secondary"
          @click="retry"
        >
          Try again
        </UiButton>
      </template>

      <KanjiList
        :class="$style.list"
        :cards="kanjiStore.items"
      />
    </LayoutLoader>

    <UiPagination
      v-if="pagination && pagination.totalPages > 1"
      :current-page="pagination.page"
      :total-pages="pagination.totalPages"
      :total-items="pagination.total"
      :page-size="pagination.limit"
      :disabled="kanjiStore.status === 'loading'"
      aria-label="Kanji pages"
      @change="handlePageChange"
    />
  </UiContainer>
</template>

<style lang="scss" module>
.ContentPage {
  padding-top: 5rem;
  padding-bottom: 5rem;

  @include respond-to(tablet) {
    padding-top: 4rem;
    padding-bottom: 4rem;
  }

  @include respond-to(mobile) {
    padding-top: 2.4rem;
    padding-bottom: 2.4rem;
  }
}

.header {
  display: flex;
  align-items: center;
  gap: .8rem;
  scroll-margin-top: calc($header-h + 1.6rem);

  @include respond-to(mobile) {
    scroll-margin-top: calc($header-h-m + 1.2rem);
  }
}

.title {
  font-size: 3.2rem;
  font-weight: 700;
  line-height: 1.2;

  @include respond-to(mobile) {
    font-size: 2.6rem;
  }
}

.list {
  margin-top: 4rem;

  @include respond-to(tablet) {
    margin-top: 2.4rem;
  }

  @include respond-to(mobile) {
    margin-top: 1.6rem;
  }
}
</style>
