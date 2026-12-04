<script setup lang="ts">
import { computed, watch } from 'vue'
import { useGrammarStore } from '~/stores/grammar'

const GRAMMAR_PAGE_SIZE = 12

const grammarStore = useGrammarStore()
const catalogQuery = useCatalogQuery({
  pageSize: GRAMMAR_PAGE_SIZE,
  filterKeys: ['q', 'level', 'category', 'tag', 'formality', 'core'] as const,
})
const { target: resultsStart, enable: enableResultsScroll } = useCatalogScroll(catalogQuery.queryKey)

const pagination = computed(() => grammarStore.pagination)
let catalogInitialized = false
let initialQueryKey: string | null = null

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

  // A newer route query may have started another request while this one was pending.
  if (catalogQuery.queryKey.value !== requestKey || grammarStore.status !== 'success') {
    return
  }

  await catalogQuery.clampPage(grammarStore.pagination?.totalPages ?? 0)
}

function handlePageChange(page: number): void {
  void catalogQuery.setPage(page)
}

watch(catalogQuery.queryKey, (nextQueryKey) => {
  // The initial URL normalization is followed by one explicit initial request.
  // A changed key during that request is different: it can be a server-side page clamp.
  if (!catalogInitialized && (initialQueryKey === null || nextQueryKey === initialQueryKey)) {
    return
  }

  void loadGrammar()
})

onMounted(async () => {
  await catalogQuery.normalizeQueryInUrl()
  initialQueryKey = catalogQuery.queryKey.value
  await loadGrammar()

  catalogInitialized = true
  enableResultsScroll()
})
</script>

<template>
  <main :class="[$style.GrammarPage, 'container']">
    <header :class="$style.header">
      <h1 :class="$style.title">
        Japanese Grammar
      </h1>

      <p :class="$style.description">
        This section covers Japanese grammar patterns, from basic verb forms to expressions used in everyday conversation. Each entry explains what a pattern means, how it is formed, and how it is used in a sentence.
      </p>
    </header>

    <section :class="$style.catalog">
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
  </main>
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
  border-bottom: .1rem solid $border;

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
