<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import type { Formality, JlptLevel } from '~/types/general'
import type { Status } from '~/types/store'
import { FORMALITY_LABELS } from '~/utils/grammar'
import type {
  GrammarFacetCount,
  GrammarFacetsResponse,
  GrammarFilterChange,
  GrammarFilterKey,
  GrammarFilterSpecsResponse,
} from '~/types/grammar'

type Props = {
  filters: Record<string, string>
  specs: GrammarFilterSpecsResponse | null
  specsStatus: Status
  specsError: string | null
  facets: GrammarFacetsResponse | null
  facetsStatus: Status
  facetsError: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'change': [filter: GrammarFilterChange]
  'clear': []
  'retry-specs': []
  'retry-facets': []
}>()

const idPrefix = `grammar-filters-${useId()}`
const searchId = `${idPrefix}-search`
const searchValue = ref(props.filters.q ?? '')
const isComposing = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | null = null

const activeFilterCount = computed(() => Object.values(props.filters)
  .filter(value => value.trim().length > 0).length)

const activeFilterLabel = computed(() => (
  `${activeFilterCount.value} active ${activeFilterCount.value === 1 ? 'filter' : 'filters'}`
))

const isSpecsLoading = computed(() => props.specsStatus === 'idle' || props.specsStatus === 'loading')
const isFacetsLoading = computed(() => props.facetsStatus === 'loading')

function getFacetCount<TValue extends string | boolean>(
  values: GrammarFacetCount<TValue>[] | undefined,
  value: TValue,
): number | undefined {
  if (!props.facets || !values) {
    return undefined
  }

  return values.find(item => item.value === value)?.count ?? 0
}

function formatFacetOption(label: string, count: number | undefined): string {
  return count === undefined ? label : `${label} (${count})`
}

function isFacetUnavailable(count: number | undefined, key: GrammarFilterKey, value: string): boolean {
  return count === 0 && props.filters[key] !== value
}

const levelOptions = computed(() => (props.specs?.jlptLevels ?? []).map((level: JlptLevel) => {
  const count = getFacetCount(props.facets?.jlptLevels, level)

  return {
    value: level,
    label: formatFacetOption(`JLPT ${level}`, count),
    disabled: isFacetUnavailable(count, 'level', level),
  }
}))

const categoryOptions = computed(() => (props.specs?.categories ?? []).map((category) => {
  const count = getFacetCount(props.facets?.categories, category.slug)

  return {
    value: category.slug,
    label: formatFacetOption(category.nameEn, count),
    disabled: isFacetUnavailable(count, 'category', category.slug),
  }
}))

const formalityOptions = computed(() => (props.specs?.formalities ?? []).map((formality: Formality) => {
  const count = getFacetCount(props.facets?.formalities, formality)

  return {
    value: formality,
    label: formatFacetOption(FORMALITY_LABELS[formality], count),
    disabled: isFacetUnavailable(count, 'formality', formality),
  }
}))

const tagOptions = computed(() => (props.specs?.tags ?? []).map((tag) => {
  const count = getFacetCount(props.facets?.tags, tag.slug)

  return {
    value: tag.slug,
    label: formatFacetOption(tag.labelEn, count),
    disabled: isFacetUnavailable(count, 'tag', tag.slug),
  }
}))

const coreOptions = computed(() => (props.specs?.coreValues ?? [true, false]).map((value) => {
  const stringValue = String(value)
  const count = getFacetCount(props.facets?.core, value)

  return {
    value: stringValue,
    label: formatFacetOption(value ? 'Core grammar' : 'Non-core grammar', count),
    disabled: isFacetUnavailable(count, 'core', stringValue),
  }
}))

function clearSearchTimer(): void {
  if (searchTimer !== null) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
}

function scheduleSearch(value: string): void {
  clearSearchTimer()
  searchTimer = setTimeout(() => {
    searchTimer = null
    emit('change', { key: 'q', value: value.trim() || null })
  }, 350)
}

function handleSearchInput(value: string): void {
  searchValue.value = value

  if (!isComposing.value) {
    scheduleSearch(value)
  }
}

function handleCompositionStart(): void {
  isComposing.value = true
  clearSearchTimer()
}

function handleCompositionEnd(value: string): void {
  isComposing.value = false
  searchValue.value = value
  scheduleSearch(value)
}

function handleFilterChange(key: GrammarFilterKey, value: string): void {
  emit('change', { key, value: value || null })
}

function handleClear(): void {
  clearSearchTimer()
  searchValue.value = ''
  emit('clear')
}

watch(() => props.filters.q ?? '', (value) => {
  if (value === searchValue.value) {
    return
  }

  clearSearchTimer()
  searchValue.value = value
})

onBeforeUnmount(clearSearchTimer)
</script>

<template>
  <section
    :class="$style.GrammarFilters"
    :aria-busy="isFacetsLoading"
    aria-label="Filter grammar patterns"
  >
    <header :class="$style.header">
      <div :class="$style.headingGroup">
        <h2 :class="$style.title">
          Filter grammar
        </h2>
        <span
          v-if="isSpecsLoading"
          :class="$style.status"
          aria-live="polite"
        >
          Loading options…
        </span>
        <span
          v-else-if="isFacetsLoading"
          :class="$style.status"
          aria-live="polite"
        >
          Updating counts…
        </span>
        <span
          v-else-if="activeFilterCount > 0"
          :class="$style.status"
        >
          {{ activeFilterLabel }}
        </span>
      </div>

      <button
        v-if="activeFilterCount > 0"
        type="button"
        :class="$style.clearButton"
        @click="handleClear"
      >
        Clear all
      </button>
    </header>

    <div :class="$style.fields">
      <div :class="$style.searchField">
        <label
          :for="searchId"
          :class="$style.label"
        >
          Search
        </label>
        <UiInput
          :id="searchId"
          :model-value="searchValue"
          type="search"
          :max-length="100"
          placeholder="Search by pattern, meaning or keyword"
          size="compact"
          @update:model-value="handleSearchInput"
          @composition-start="handleCompositionStart"
          @composition-end="handleCompositionEnd"
        />
      </div>

      <GrammarFiltersField
        :id="`${idPrefix}-level`"
        label="JLPT level"
        :model-value="filters.level ?? ''"
        :options="levelOptions"
        empty-option-label="All levels"
        :disabled="isSpecsLoading || levelOptions.length === 0"
        @update:model-value="handleFilterChange('level', $event)"
      />

      <GrammarFiltersField
        :id="`${idPrefix}-category`"
        label="Category"
        :model-value="filters.category ?? ''"
        :options="categoryOptions"
        empty-option-label="All categories"
        :disabled="isSpecsLoading || categoryOptions.length === 0"
        @update:model-value="handleFilterChange('category', $event)"
      />

      <GrammarFiltersField
        :id="`${idPrefix}-formality`"
        label="Formality"
        :model-value="filters.formality ?? ''"
        :options="formalityOptions"
        empty-option-label="All registers"
        :disabled="isSpecsLoading || formalityOptions.length === 0"
        @update:model-value="handleFilterChange('formality', $event)"
      />

      <GrammarFiltersField
        :id="`${idPrefix}-tag`"
        label="Topic"
        :model-value="filters.tag ?? ''"
        :options="tagOptions"
        empty-option-label="All topics"
        :disabled="isSpecsLoading || tagOptions.length === 0"
        @update:model-value="handleFilterChange('tag', $event)"
      />

      <GrammarFiltersField
        :id="`${idPrefix}-core`"
        label="Content"
        :model-value="filters.core ?? ''"
        :options="coreOptions"
        empty-option-label="All patterns"
        :disabled="isSpecsLoading || coreOptions.length === 0"
        @update:model-value="handleFilterChange('core', $event)"
      />
    </div>

    <div
      v-if="specsStatus === 'error'"
      :class="$style.message"
      role="alert"
    >
      <span>
        {{ specsError || 'Filter specifications could not be loaded.' }}
      </span>
      <UiButton
        tag="button"
        type="secondary"
        @click="emit('retry-specs')"
      >
        Retry specifications
      </UiButton>
    </div>

    <div
      v-if="facetsStatus === 'error'"
      :class="$style.message"
      role="alert"
    >
      <span>
        {{ facetsError || 'Filter counts could not be updated.' }}
      </span>
      <UiButton
        tag="button"
        type="secondary"
        @click="emit('retry-facets')"
      >
        Retry counts
      </UiButton>
    </div>
  </section>
</template>

<style lang="scss" module>
.GrammarFilters {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 2rem;
  padding: 1.4rem;
  background: $color-surface-muted;
  border: .1rem solid $color-border;
  border-radius: .8rem;

  @include respond-to(mobile) {
    gap: .8rem;
    margin-bottom: 1.6rem;
    padding: 1.2rem;
  }
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
}

.headingGroup {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: .8rem;
  min-width: 0;
}

.title {
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1.3;
}

.status {
  color: $color-text-secondary;
  font-size: 1.1rem;
  line-height: 1.3;
}

.clearButton {
  flex: 0 0 auto;
  padding: .3rem 0;
  background: transparent;
  color: $color-text-secondary;
  font-size: 1.2rem;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    color: $color-text-primary;
  }

  &:focus-visible {
    outline: .2rem solid $color-accent;
    outline-offset: .2rem;
  }
}

.fields {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: end;
  gap: 1rem;

  @include respond-to(tablet) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @include respond-to(mobile) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .8rem;
  }
}

.searchField {
  display: flex;
  grid-column: span 2;
  flex-direction: column;
  gap: .4rem;
  min-width: 0;

  @include respond-to(tablet) {
    grid-column: 1 / -1;
  }
}

.label {
  color: $color-text-secondary;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.3;
}

.message {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .8rem;
  color: $color-danger;
  font-size: 1.2rem;
}
</style>
