<script setup lang="ts">
withDefaults(defineProps<{
  item: GrammarDetailData
}>(), {
})
</script>

<template>
  <section
    v-if="item.explanationEn"
    :class="$style.GrammarItemExplanation"
  >
    <h2 :class="$style.title">
      Explanation
    </h2>

    <p :class="$style.text">
      {{ item.explanationEn }}
    </p>
  </section>
</template>

<style lang="scss" module>
.GrammarItemExplanation {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}

.text {
  font-size: 1.5rem;
  line-height: 1.7;
  white-space: pre-line;
}
</style>
