<script setup lang="ts">
defineProps<{
  items: GrammarRelationData[]
}>()

function relationLabel(value: string): string {
  const labels: Record<string, string> = {
    contrast: 'Contrast',
    similar: 'Similar pattern',
    synonym: 'Similar meaning',
    opposite: 'Opposite meaning',
    prerequisite: 'Prerequisite',
  }

  return labels[value] || value.replaceAll('_', ' ').replace(/\b\w/gu, letter => letter.toLocaleUpperCase())
}
</script>

<template>
  <section
    v-if="items.length"
    :class="$style.GrammarItemRelated"
  >
    <h2 :class="$style.title">
      Related grammar
    </h2>

    <div :class="$style.list">
      <UiCard
        v-for="item in items"
        :key="item.id"
        :to="`/grammar/${item.id}/`"
        :class="$style.card"
      >
        <div :class="$style.cardHeader">
          <h3
            :class="$style.pattern"
            lang="ja"
          >
            {{ item.pattern }}
          </h3>
          <UiTag size="small">
            {{ relationLabel(item.relationType) }}
          </UiTag>
        </div>

        <p
          v-if="item.meaningEn"
          :class="$style.meaning"
        >
          {{ item.meaningEn }}
        </p>

        <p
          v-if="item.noteEn"
          :class="$style.note"
        >
          {{ item.noteEn }}
        </p>
      </UiCard>
    </div>
  </section>
</template>

<style lang="scss" module>
.GrammarItemRelated {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}

.list {
  display: flex;
  flex-direction: column;
  gap: .8rem;
}

.card {
  display: flex;
  flex-direction: column;
  gap: .9rem;
  min-width: 0;
  padding: 1.6rem;
}

.cardHeader {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: .8rem;
}

.pattern {
  font-size: 1.8rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.meaning {
  font-size: 1.4rem;
  font-weight: 600;
  line-height: 1.5;
}

.note {
  color: $color-text-secondary;
  font-size: 1.3rem;
  line-height: 1.6;
}
</style>
