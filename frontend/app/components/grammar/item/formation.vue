<script setup lang="ts">
const props = defineProps<{
  item: GrammarDetailData
}>()

function normalizeTokens(value: string | null | undefined): Set<string> {
  const tokens = value?.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return new Set(tokens)
}

function isNearDuplicate(first: string | null | undefined, second: string | null | undefined): boolean {
  if (!first || !second) return false

  const firstTokens = normalizeTokens(first)
  const secondTokens = normalizeTokens(second)
  if (!firstTokens.size || !secondTokens.size) return false

  let shared = 0
  for (const token of firstTokens) {
    if (secondTokens.has(token)) shared++
  }

  const total = firstTokens.size + secondTokens.size - shared
  return total > 0 && shared / total >= 0.78
}

const casualFormation = computed(() =>
  props.item.formationCasualEn || props.item.connectionSummaryEn || '',
)

const casualLabel = computed(() =>
  props.item.formationCasualEn ? 'Casual' : 'General pattern',
)

function sameText(first: string | null | undefined, second: string | null | undefined): boolean {
  if (!first || !second) return false
  return first.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    === second.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const politeFormation = computed(() => {
  const value = props.item.formationPoliteEn
  return value && !sameText(value, casualFormation.value) ? value : ''
})

const distinctSummary = computed(() => {
  const value = props.item.connectionSummaryEn
  return value && !isNearDuplicate(value, casualFormation.value) ? value : ''
})

const connectionRows = computed(() =>
  (props.item.connections ?? []).filter(connection =>
    connection.precedingFormEn || connection.resultPattern || connection.ruleEn,
  ),
)

function formatTargetType(value: string): string {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/gu, letter => letter.toLocaleUpperCase())
}

function isDistinctRule(rule: string | null, connection: GrammarConnectionData): boolean {
  if (!rule) return false

  return ![
    casualFormation.value,
    distinctSummary.value,
    connection.precedingFormEn,
  ].some(value => isNearDuplicate(rule, value))
}
</script>

<template>
  <section
    v-if="casualFormation || politeFormation || distinctSummary || connectionRows.length"
    :class="$style.GrammarItemFormation"
  >
    <h2 :class="$style.title">
      How to form it
    </h2>

    <div :class="$style.formList">
      <div
        v-if="casualFormation"
        :class="$style.formCard"
      >
        <span :class="$style.formLabel">{{ casualLabel }}</span>
        <p :class="$style.formText">
          {{ casualFormation }}
        </p>
      </div>

      <div
        v-if="politeFormation"
        :class="$style.formCard"
      >
        <span :class="$style.formLabel">Polite</span>
        <p :class="$style.formText">
          {{ politeFormation }}
        </p>
      </div>
    </div>

    <p
      v-if="distinctSummary"
      :class="$style.summary"
    >
      {{ distinctSummary }}
    </p>

    <div
      v-if="connectionRows.length"
      :class="$style.connections"
    >
      <h3 :class="$style.subTitle">
        Connection pattern
      </h3>

      <div
        v-for="connection in connectionRows"
        :key="connection.order"
        :class="$style.connection"
      >
        <span
          v-if="connection.targetType"
          :class="$style.targetType"
        >
          {{ formatTargetType(connection.targetType) }}
        </span>

        <div
          v-if="connection.precedingFormEn || connection.resultPattern"
          :class="$style.formula"
        >
          <span v-if="connection.precedingFormEn">{{ connection.precedingFormEn }}</span>
          <span
            v-if="connection.precedingFormEn && connection.resultPattern"
            :class="$style.arrow"
            aria-hidden="true"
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
          v-if="isDistinctRule(connection.ruleEn, connection)"
          :class="$style.rule"
        >
          {{ connection.ruleEn }}
        </p>
      </div>
    </div>
  </section>
</template>

<style lang="scss" module>
.GrammarItemFormation {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}

.formList {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;

  @include respond-to(mobile) {
    grid-template-columns: 1fr;
  }
}

.formCard {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: .7rem;
  padding: 1.6rem;
  border: .1rem solid $border;
  border-radius: .8rem;
  background-color: $bg-tertiary;
}

.formLabel,
.targetType {
  color: $text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: .03em;
  text-transform: uppercase;
}

.formText,
.summary,
.rule {
  font-size: 1.4rem;
  line-height: 1.65;
  white-space: pre-line;
}

.connections {
  display: flex;
  flex-direction: column;
  gap: .8rem;
  padding-top: 1.2rem;
  border-top: .1rem solid $border;
}

.subTitle {
  font-size: 1.4rem;
  font-weight: 600;
}

.connection {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: .7rem;
}

.formula {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .8rem;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.arrow {
  color: $text-muted;
}

.rule {
  color: $text-secondary;
}
</style>
