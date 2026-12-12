<script setup lang="ts">
import { computed, watch } from 'vue'
import { useGrammarStore } from '~/stores/grammar'
import type { CatalogQueryValue } from '~/types/catalog'
import type { GrammarFilterChange, GrammarFilterKey } from '~/types/grammar'
import { GRAMMAR_FILTER_KEYS, normalizeGrammarFilterState, serializeGrammarFilters } from '~/utils/grammar-filters'

const GRAMMAR_PAGE_SIZE = 12
const grammarStore = useGrammarStore()
const catalogQuery = useCatalogQuery({
  pageSize: GRAMMAR_PAGE_SIZE,
  filterKeys: GRAMMAR_FILTER_KEYS,
})
const { target: resultsStart, scrollToResults } = useCatalogScroll()

const pagination = computed(() => grammarStore.pagination)
const activeFilters = computed(() => catalogQuery.filters.value)
const filtersKey = computed(() => serializeGrammarFilters(catalogQuery.filters.value))
const currentFacets = computed(() => (
  grammarStore.facetsFiltersKey === filtersKey.value ? grammarStore.facets : null
))

let catalogInitialized = false

useSeoMeta({
  title: 'Kanotoba / Grammar',
  description: 'Explore Japanese grammar patterns, learn what they mean, and see how they are used.',
})

async function loadGrammar(): Promise<void> {
  const requestKey = catalogQuery.queryKey.value
  const request = {
    ...catalogQuery.request.value,
    filters: { ...catalogQuery.request.value.filters },
  }

  await grammarStore.fetchPage(request)

  if (catalogQuery.queryKey.value !== requestKey || grammarStore.status !== 'success') {
    return
  }

  await catalogQuery.clampPage(grammarStore.pagination?.totalPages ?? 0)
}

async function loadFacets(force = false): Promise<void> {
  const requestKey = filtersKey.value
  const filters = { ...catalogQuery.filters.value }

  await grammarStore.fetchFacets(filters, force)

  // Ignore completions for filter combinations that are no longer active.
  if (filtersKey.value !== requestKey) {
    return
  }
}

async function normalizeAvailableFilters(): Promise<void> {
  if (!grammarStore.specs) {
    return
  }

  const normalized = normalizeGrammarFilterState(catalogQuery.filters.value, grammarStore.specs)
  const updates: Partial<Record<GrammarFilterKey, CatalogQueryValue>> = {}

  for (const key of GRAMMAR_FILTER_KEYS) {
    const currentValue = catalogQuery.filters.value[key]
    const normalizedValue = normalized[key]

    if (currentValue !== normalizedValue) {
      updates[key] = normalizedValue ?? null
    }
  }

  if (Object.keys(updates).length > 0) {
    await catalogQuery.setFilters(updates, { replace: true })
  }
}

function handleFilterChange(filter: GrammarFilterChange): void {
  const updates: Partial<Record<GrammarFilterKey, CatalogQueryValue>> = {
    [filter.key]: filter.value,
  }

  void catalogQuery.setFilters(updates, {
    replace: filter.key === 'q',
  })
}

function handleClearFilters(): void {
  void catalogQuery.clearFilters()
}

function handlePageChange(page: number): void {
  const previousPage = catalogQuery.page.value

  void catalogQuery.setPage(page).then(async () => {
    if (catalogQuery.page.value !== previousPage) {
      await scrollToResults()
    }
  })
}

async function retrySpecs(): Promise<void> {
  await grammarStore.fetchSpecs(true)
  await normalizeAvailableFilters()
}

async function retryFacets(): Promise<void> {
  await loadFacets(true)
}

watch(catalogQuery.queryKey, () => {
  if (catalogInitialized) {
    void loadGrammar()
  }
})

watch(filtersKey, () => {
  if (catalogInitialized) {
    void loadFacets()
  }
})

onMounted(async () => {
  await catalogQuery.normalizeQueryInUrl()

  const initialQueryKey = catalogQuery.queryKey.value
  const initialFiltersKey = filtersKey.value

  await Promise.all([
    grammarStore.fetchSpecs(),
    loadGrammar(),
    loadFacets(),
  ])

  await normalizeAvailableFilters()

  // Deep links can contain values that are no longer present in the specs.
  // Fetch the normalized result set and facets once before enabling watchers.
  if (catalogQuery.queryKey.value !== initialQueryKey) {
    await loadGrammar()
  }

  if (filtersKey.value !== initialFiltersKey) {
    await loadFacets()
  }

  catalogInitialized = true
})
</script>

<template>
  <UiContainer
    tag="main"
    :class="$style.GrammarPage"
  >
    <header :class="$style.header">
      <h1 :class="$style.title">
        Japanese Grammar
      </h1>

      <p :class="$style.description">
        This section covers Japanese grammar patterns, from basic verb forms to expressions used in everyday conversation. Each entry explains what a pattern means, how it is formed, and how it is used in a sentence.
      </p>
    </header>

    <section :class="$style.catalog">
      <GrammarFilters
        :filters="activeFilters"
        :specs="grammarStore.specs"
        :specs-status="grammarStore.specsStatus"
        :specs-error="grammarStore.specsError"
        :facets="currentFacets"
        :facets-status="grammarStore.facetsStatus"
        :facets-error="grammarStore.facetsError"
        @change="handleFilterChange"
        @clear="handleClearFilters"
        @retry-specs="retrySpecs"
        @retry-facets="retryFacets"
      />

      <div
        ref="resultsStart"
        :class="$style.resultsHeader"
      >
        <h2 :class="$style.resultsTitle">
          Grammar patterns
        </h2>

        <UiTag
          v-if="pagination && pagination.total > 0"
          size="small"
        >
          {{ pagination.total }}
        </UiTag>
      </div>

      <LayoutLoader
        :status="grammarStore.status"
        :is-empty="grammarStore.items.length === 0"
        loading-message="Loading grammar patterns"
        @retry="loadGrammar"
      >
        <template #loading>
          <div :class="$style.grid">
            <GrammarCardSkeleton
              v-for="item in GRAMMAR_PAGE_SIZE"
              :key="`skeleton-${item}`"
            />
          </div>
        </template>

        <template #empty>
          <p>No grammar patterns found.</p>
        </template>

        <template #error="{ hasContent, retry }">
          <p>
            {{ hasContent ? 'Could not update grammar. Showing the previous results.' : 'Could not load grammar.' }}
          </p>
          <UiButton
            tag="button"
            type="secondary"
            @click="retry"
          >
            Try again
          </UiButton>
        </template>

        <div :class="$style.grid">
          <GrammarCard
            v-for="item in grammarStore.items"
            :key="item.id"
            :item="item"
          />
        </div>
      </LayoutLoader>

      <UiPagination
        v-if="pagination && pagination.totalPages > 1"
        :current-page="pagination.page"
        :total-pages="pagination.totalPages"
        :total-items="pagination.total"
        :page-size="pagination.limit"
        :disabled="grammarStore.status === 'loading'"
        aria-label="Grammar pages"
        @change="handlePageChange"
      />
    </section>
  </UiContainer>
</template>

<style lang="scss" module>
.GrammarPage {
  padding-top: 5rem;
  padding-bottom: 5rem;

  @include respond-to(tablet) {
    padding-top: 4rem;
    padding-bottom: 4rem;
  }

  @include respond-to(mobile) {
    padding-top: 3rem;
    padding-bottom: 3rem;
  }
}

.header {
  padding-bottom: 4rem;
  border-bottom: .1rem solid $color-border;

  @include respond-to(mobile) {
    padding-bottom: 2.4rem;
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

.description {
  max-width: 94rem;
  margin-top: 1.6rem;
  font-size: 1.6rem;
  line-height: 1.7;

  @include respond-to(mobile) {
    font-size: 1.5rem;
  }
}

.catalog {
  padding-top: 3.2rem;

  @include respond-to(mobile) {
    padding-top: 2.4rem;
  }
}

.resultsHeader {
  display: flex;
  align-items: center;
  gap: .8rem;
  margin-bottom: 1.6rem;
  scroll-margin-top: calc($header-h + 1.6rem);

  @include respond-to(mobile) {
    scroll-margin-top: calc($header-h-m + 1.2rem);
  }
}

.resultsTitle {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.3;
  text-transform: uppercase;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.6rem;

  @include respond-to(mobile) {
    grid-template-columns: 1fr;
    gap: 1.2rem;
  }
}
</style>
