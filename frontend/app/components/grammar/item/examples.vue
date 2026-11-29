<script setup lang="ts">
defineProps<{
  examples: GrammarExampleData[]
}>()

function registerLabel(example: GrammarExampleData): string {
  if (example.registerLabelEn) return example.registerLabelEn
  if (!example.register) return ''

  return example.register
    .replaceAll('_', ' ')
    .replace(/\b\w/gu, letter => letter.toLocaleUpperCase())
}
</script>

<template>
  <section
    v-if="examples.length"
    :class="$style.GrammarItemExamples"
  >
    <div :class="$style.header">
      <h2 :class="$style.title">
        Examples
      </h2>
      <UiTag size="small">
        {{ examples.length }}
      </UiTag>
    </div>

    <ol :class="$style.list">
      <li
        v-for="(example, index) in examples"
        :key="example.order"
        :class="$style.listItem"
      >
        <UiCard :class="$style.card">
          <div :class="$style.exampleHeader">
            <span :class="$style.exampleNumber">
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <UiTag
              v-if="registerLabel(example)"
              size="small"
            >
              {{ registerLabel(example) }}
            </UiTag>
          </div>

          <div :class="$style.exampleMain">
            <p
              :class="$style.japanese"
              lang="ja"
            >
              {{ example.japanese }}
            </p>

            <p
              v-if="example.romaji"
              :class="$style.romaji"
            >
              {{ example.romaji }}
            </p>

            <p
              v-if="example.translationEn"
              :class="$style.translation"
            >
              {{ example.translationEn }}
            </p>
          </div>

          <p
            v-if="example.contextNoteEn"
            :class="$style.context"
          >
            {{ example.contextNoteEn }}
          </p>
        </UiCard>
      </li>
    </ol>
  </section>
</template>

<style lang="scss" module>
.GrammarItemExamples {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.header {
  display: flex;
  align-items: center;
  gap: .8rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.listItem {
  min-width: 0;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  padding: 1.8rem;
}

.exampleHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.exampleNumber {
  color: $text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.exampleMain {
  display: flex;
  flex-direction: column;
  gap: .7rem;
  min-width: 0;
}

.japanese {
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.65;
  overflow-wrap: anywhere;

  @include respond-to(mobile) {
    font-size: 1.8rem;
  }
}

.romaji {
  color: $text-muted;
  font-size: 1.3rem;
  line-height: 1.5;
}

.translation {
  font-size: 1.5rem;
  line-height: 1.6;
}

.context {
  padding-top: 1rem;
  border-top: .1rem solid $border;
  color: $text-secondary;
  font-size: 1.3rem;
  line-height: 1.6;
}
</style>
