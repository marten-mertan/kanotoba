<script setup lang="ts">
import { useGrammarItemStore } from '~/stores/grammarItem'

const grammarItemStore = useGrammarItemStore()
const route = useRoute()

const grammarId = computed(() => {
  const value = route.params.slug
  return Array.isArray(value) ? value[0] : value
})

const seoTitle = computed(() => {
  const pattern = grammarItemStore.item?.pattern
  return pattern ? `Kanotoba / Grammar / ${pattern}` : `Kanotoba / Grammar / ${grammarId.value}`
})

const seoDescription = computed(() =>
  grammarItemStore.item?.meaningEn || 'Japanese grammar pattern: meaning, formation, explanation, and examples.',
)

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
})

function loadGrammar(): void {
  const id = grammarId.value

  if (!id) {
    grammarItemStore.resetItem()
    return
  }

  void grammarItemStore.fetchItem(id)
}

onMounted(loadGrammar)

watch(grammarId, () => {
  loadGrammar()
})
</script>

<template>
  <main :class="[$style.ContentPage, 'container']">
    <NuxtLink
      to="/grammar/"
      :class="$style.backLink"
    >
      ← Back to grammar
    </NuxtLink>

    <LayoutLoader
      :status="grammarItemStore.status"
      error-message="An error occurred while loading this grammar pattern."
      :is-empty="!grammarItemStore.item"
      empty-message="No grammar pattern found."
    >
      <GrammarItem
        v-if="grammarItemStore.item"
        :item="grammarItemStore.item"
      />
    </LayoutLoader>
  </main>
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

.backLink {
  display: inline-block;
  margin-bottom: 2.4rem;
  color: $text-secondary;
  font-size: 1.4rem;
  text-decoration: none;

  &:hover {
    color: $text-primary;
    text-decoration: underline;
  }
}
</style>
