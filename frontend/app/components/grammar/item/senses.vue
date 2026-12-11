<script setup lang="ts">
defineProps<{
  senses: GrammarSenseData[]
}>()
</script>

<template>
  <section
    v-if="senses.length > 1"
    :class="$style.GrammarItemSenses"
  >
    <h2 :class="$style.title">
      Meanings in context
    </h2>

    <div :class="$style.list">
      <UiCard
        v-for="(sense, index) in senses"
        :key="sense.order"
        :class="$style.card"
      >
        <span :class="$style.senseNumber">Sense {{ index + 1 }}</span>

        <p
          v-if="sense.meaningEn"
          :class="$style.meaning"
        >
          {{ sense.meaningEn }}
        </p>

        <p
          v-if="sense.nuanceEn"
          :class="$style.nuance"
        >
          {{ sense.nuanceEn }}
        </p>
      </UiCard>
    </div>
  </section>
</template>

<style lang="scss" module>
.GrammarItemSenses {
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
  gap: .7rem;
  min-width: 0;
  padding: 1.6rem;
}

.senseNumber {
  color: $color-text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: .03em;
  text-transform: uppercase;
}

.meaning {
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.5;
}

.nuance {
  color: $color-text-secondary;
  font-size: 1.4rem;
  line-height: 1.6;
}
</style>
