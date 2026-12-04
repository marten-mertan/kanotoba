<script setup lang="ts">
const props = withDefaults(defineProps<{
  count?: number
}>(), {
  count: 24,
})

const skeletonItems = computed(() =>
  Array.from({ length: Math.max(0, Math.trunc(props.count)) }, (_, index) => index),
)
</script>

<template>
  <KanjiList :class="$style.KanjiListSkeleton">
    <UiCard
      v-for="item in skeletonItems"
      :key="`skeleton-${item}`"
      :class="$style.card"
    >
      <UiShimmer
        width="3.2rem"
        height="3.2rem"
      />
      <UiShimmer
        width="62%"
        height="1.6rem"
      />
    </UiCard>
  </KanjiList>
</template>

<style lang="scss" module>
.KanjiListSkeleton {
  //
}

.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 1.2rem;
  width: 100%;
  min-width: 0;
  height: 14.4rem;
  padding: 4rem 1.6rem 1.6rem;
}
</style>
