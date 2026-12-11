<script setup lang="ts">
const props = withDefaults(defineProps<{
  status: Status
  errorMessage?: string
  isEmpty: boolean
  emptyMessage?: string
  loadingMessage?: string
}>(), {
  errorMessage: 'An error occurred.',
  emptyMessage: 'No data found.',
  loadingMessage: 'Loading content',
})

const emit = defineEmits<{
  retry: []
}>()

const isLoading = computed(() =>
  props.status === 'idle' || props.status === 'loading',
)

const isInitialLoading = computed(() =>
  props.status === 'idle' || (props.status === 'loading' && props.isEmpty),
)

const isRefreshing = computed(() =>
  props.status === 'loading' && !props.isEmpty,
)

const hasContent = computed(() =>
  !props.isEmpty
  && (props.status === 'success' || props.status === 'loading' || props.status === 'error'),
)

function retry(): void {
  emit('retry')
}
</script>

<template>
  <div
    :class="$style.LayoutLoader"
    :aria-busy="isLoading"
  >
    <div
      v-if="isInitialLoading"
      :class="$style.loading"
      aria-hidden="true"
    >
      <slot name="loading" />
    </div>

    <template v-else-if="hasContent">
      <div :class="$style.content">
        <slot />

        <UiShimmer
          v-if="isRefreshing"
          variant="overlay"
        />
      </div>

      <div
        v-if="props.status === 'error'"
        :class="$style.feedback"
        role="alert"
      >
        <slot
          name="error"
          :has-content="true"
          :retry="retry"
        >
          <p>{{ props.errorMessage }}</p>
        </slot>
      </div>
    </template>

    <div
      v-else-if="props.status === 'error'"
      :class="$style.feedback"
      role="alert"
    >
      <slot
        name="error"
        :has-content="false"
        :retry="retry"
      >
        <p>{{ props.errorMessage }}</p>
      </slot>
    </div>

    <div
      v-else-if="props.status === 'success' && props.isEmpty"
      :class="$style.feedback"
    >
      <slot name="empty">
        <p>{{ props.emptyMessage }}</p>
      </slot>
    </div>

    <span
      v-if="isLoading"
      :class="$style.visuallyHidden"
      role="status"
      aria-live="polite"
    >
      {{ props.loadingMessage }}
    </span>
  </div>
</template>

<style lang="scss" module>
.LayoutLoader {
  width: 100%;
  min-width: 0;
}

.loading,
.content {
  position: relative;
  min-width: 0;
}

.content {
  display: flow-root;
}

.feedback {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.2rem;
  padding-top: 2rem;
  color: $color-text-secondary;
}

.visuallyHidden {
  position: absolute;
  width: .1rem;
  height: .1rem;
  padding: 0;
  margin: -.1rem;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
