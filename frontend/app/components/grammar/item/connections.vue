<script setup lang="ts">
withDefaults(defineProps<{
  connections: GrammarConnectionData[]
}>(), {
})
</script>

<template>
  <section
    v-if="connections.length"
    :class="$style.GrammarItemConnections"
  >
    <h2 :class="$style.title">
      Connection rules
    </h2>

    <div :class="$style.list">
      <UiCard
        v-for="connection in connections"
        :key="connection.order"
        :class="$style.card"
      >
        <span
          v-if="connection.targetType"
          :class="$style.targetType"
        >
          {{ connection.targetType }}
        </span>

        <div
          v-if="connection.precedingFormEn || connection.resultPattern"
          :class="$style.formula"
        >
          <span v-if="connection.precedingFormEn">
            {{ connection.precedingFormEn }}
          </span>

          <span
            v-if="connection.precedingFormEn && connection.resultPattern"
            :class="$style.separator"
          >
            →
          </span>

          <span
            v-if="connection.resultPattern"
            lang="ja"
          >
            {{ connection.resultPattern }}
          </span>
        </div>

        <p
          v-if="connection.ruleEn"
          :class="$style.rule"
        >
          {{ connection.ruleEn }}
        </p>
      </UiCard>
    </div>
  </section>
</template>

<style lang="scss" module>
.GrammarItemConnections {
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
  gap: 1rem;
}

.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: .8rem;
  padding: 1.6rem;
}

.targetType {
  color: $text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  text-transform: uppercase;
}

.formula {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .8rem;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.6;
}

.separator {
  color: $text-muted;
}

.rule {
  font-size: 1.4rem;
  line-height: 1.6;
}
</style>
