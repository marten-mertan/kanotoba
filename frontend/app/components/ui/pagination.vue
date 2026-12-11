<script setup lang="ts">
const props = withDefaults(defineProps<{
  currentPage: number
  totalPages: number
  totalItems: number
  pageSize: number
  disabled?: boolean
  ariaLabel?: string
}>(), {
  disabled: false,
  ariaLabel: 'Pagination',
})

const emit = defineEmits<{
  change: [page: number]
}>()

const normalizedTotalPages = computed(() => {
  if (!Number.isFinite(props.totalPages)) {
    return 0
  }

  return Math.max(0, Math.trunc(props.totalPages))
})

const normalizedTotalItems = computed(() => {
  if (!Number.isFinite(props.totalItems)) {
    return 0
  }

  return Math.max(0, Math.trunc(props.totalItems))
})

const normalizedPageSize = computed(() => {
  if (!Number.isFinite(props.pageSize) || props.pageSize < 1) {
    return 1
  }

  return Math.trunc(props.pageSize)
})

const normalizedCurrentPage = computed(() => {
  if (normalizedTotalPages.value === 0) {
    return 1
  }

  const requestedPage = Number.isFinite(props.currentPage)
    ? Math.trunc(props.currentPage)
    : 1

  return Math.min(
    Math.max(1, requestedPage),
    normalizedTotalPages.value,
  )
})

const pageItems = computed(() => {
  const total = normalizedTotalPages.value
  const current = normalizedCurrentPage.value

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }

  if (current <= 4) {
    return [
      ...Array.from({ length: 5 }, (_, index) => index + 1),
      null,
      total,
    ]
  }

  if (current >= total - 3) {
    return [
      1,
      null,
      ...Array.from({ length: 5 }, (_, index) => total - 4 + index),
    ]
  }

  return [
    1,
    null,
    current - 1,
    current,
    current + 1,
    null,
    total,
  ]
})

const startItem = computed(() => {
  if (normalizedTotalItems.value <= 0) {
    return 0
  }

  return (normalizedCurrentPage.value - 1) * normalizedPageSize.value + 1
})

const endItem = computed(() =>
  Math.min(normalizedCurrentPage.value * normalizedPageSize.value, normalizedTotalItems.value),
)

function selectPage(page: number): void {
  if (
    props.disabled
    || page < 1
    || page > normalizedTotalPages.value
    || page === normalizedCurrentPage.value
  ) {
    return
  }

  emit('change', page)
}
</script>

<template>
  <nav
    v-if="normalizedTotalPages > 1"
    :class="$style.UiPagination"
    :aria-label="props.ariaLabel"
  >
    <p
      :class="$style.summary"
      aria-live="polite"
      aria-atomic="true"
    >
      Showing {{ startItem }}–{{ endItem }} of {{ normalizedTotalItems }}
    </p>

    <div :class="$style.controls">
      <button
        type="button"
        :class="[$style.button, $style.stepButton]"
        :disabled="props.disabled || normalizedCurrentPage <= 1"
        aria-label="Go to previous page"
        @click="selectPage(normalizedCurrentPage - 1)"
      >
        <span aria-hidden="true">←</span>
        <span>Previous</span>
      </button>

      <ol :class="$style.pageList">
        <li
          v-for="(item, index) in pageItems"
          :key="item ?? `ellipsis-${index}`"
        >
          <span
            v-if="item === null"
            :class="$style.ellipsis"
            aria-hidden="true"
          >
            …
          </span>

          <button
            v-else
            type="button"
            :class="[
              $style.button,
              $style.pageButton,
              item === normalizedCurrentPage && $style.active,
            ]"
            :disabled="props.disabled || item === normalizedCurrentPage"
            :aria-label="`Go to page ${item}`"
            :aria-current="item === normalizedCurrentPage ? 'page' : undefined"
            @click="selectPage(item)"
          >
            {{ item }}
          </button>
        </li>
      </ol>

      <span :class="$style.mobileStatus">
        Page {{ normalizedCurrentPage }} of {{ normalizedTotalPages }}
      </span>

      <button
        type="button"
        :class="[$style.button, $style.stepButton]"
        :disabled="props.disabled || normalizedCurrentPage >= normalizedTotalPages"
        aria-label="Go to next page"
        @click="selectPage(normalizedCurrentPage + 1)"
      >
        <span>Next</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  </nav>
</template>

<style lang="scss" module>
.UiPagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  padding-top: 2.4rem;

  @include respond-to(mobile) {
    flex-direction: column;
    align-items: stretch;
    gap: 1.2rem;
    padding-top: 2rem;
  }
}

.summary {
  color: $color-text-secondary;
  font-size: 1.3rem;
  line-height: 1.5;
  white-space: nowrap;

  @include respond-to(mobile) {
    text-align: center;
  }
}

.controls {
  display: flex;
  align-items: center;
  gap: .4rem;

  @include respond-to(mobile) {
    justify-content: space-between;
  }
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .6rem;
  min-width: 3.6rem;
  height: 3.6rem;
  padding: 0 .9rem;
  border: .1rem solid transparent;
  border-radius: .6rem;
  background: transparent;
  color: $color-text-primary;
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background-color $default-transition, border-color $default-transition, color $default-transition;

  &:hover:not(:disabled) {
    border-color: $color-border-hover;
    background: $color-surface-muted;
  }

  &:focus-visible {
    outline: .2rem solid $color-accent;
    outline-offset: .2rem;
  }

  &:disabled {
    cursor: default;
    opacity: .48;
  }
}

.pageList {
  display: flex;
  align-items: center;
  gap: .4rem;
  margin: 0;
  padding: 0;
  list-style: none;

  @include respond-to(mobile) {
    display: none;
  }
}

.pageButton {
  padding: 0;
}

.active {
  border-color: $color-border;
  background: $color-surface-muted;
  color: $color-text-primary;
}

.ellipsis {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.8rem;
  height: 3.6rem;
  color: $color-text-muted;
  font-size: 1.4rem;
}

.mobileStatus {
  display: none;
  color: $color-text-secondary;
  font-size: 1.3rem;
  white-space: nowrap;

  @include respond-to(mobile) {
    display: inline-flex;
    align-items: center;
  }
}
</style>
