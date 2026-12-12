<script setup lang="ts">
import { watch } from 'vue'
import { useKanjiItemStore } from '~/stores/kanjiItem'

const kanjiItemStore = useKanjiItemStore()
const route = useRoute()

useSeoMeta({
  title: 'Kanotoba / Kanji / ' + route.params.slug,
})

const slug = computed(() => {
  const value = route.params.slug

  return Array.isArray(value) ? value[0] : value
})

function loadKanji(): void {
  if (!slug.value) return

  void kanjiItemStore.fetchItem(slug.value)
}

onMounted(() => {
  loadKanji()
})

watch(slug, () => {
  loadKanji()
})
</script>

<template>
  <UiContainer
    tag="section"
    :class="$style.ContentPage"
  >
    <LayoutBack
      to="/kanji/"
    >
      Back to kanji
    </LayoutBack>

    <LayoutLoader
      :status="kanjiItemStore.status"
      :is-empty="!kanjiItemStore.item"
      loading-message="Loading kanji details"
      @retry="loadKanji"
    >
      <template #loading>
        <KanjiItemSkeleton />
      </template>

      <template #empty>
        <p>No kanji found.</p>
      </template>

      <template #error="{ retry }">
        <p>An error occurred while loading kanji.</p>
        <UiButton
          tag="button"
          type="secondary"
          @click="retry"
        >
          Try again
        </UiButton>
      </template>

      <KanjiItem
        v-if="kanjiItemStore.item"
        :item="kanjiItemStore.item"
      />
    </LayoutLoader>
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
</style>
