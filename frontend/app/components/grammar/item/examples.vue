<script setup lang="ts">
import { FORMALITY_LABELS } from '~/utils/grammar'

const props = defineProps<{
  examples: GrammarExampleData[]
  forms?: GrammarFormData[]
}>()

type Segment = {
  text: string
  reading?: string
}

// Furigana format: «漢字[かんじ]», the okurigana remains outside the brackets
const RUBY_PATTERN = /([\u4e00-\u9fff々〆ヶ]+)\[([^\]]+)\]/gu

function parseFurigana(value: string): Segment[] {
  const segments: Segment[] = []
  let lastIndex = 0

  for (const match of value.matchAll(RUBY_PATTERN)) {
    const [matched, text, reading] = match
    if (!text || !reading) continue

    const start = match.index ?? 0

    if (start > lastIndex) {
      segments.push({ text: value.slice(lastIndex, start) })
    }

    segments.push({ text, reading })
    lastIndex = start + matched.length
  }

  if (lastIndex < value.length) {
    segments.push({ text: value.slice(lastIndex) })
  }

  return segments
}

const formStructures = computed(() =>
  new Map((props.forms ?? []).map(form => [form.key, form.structure])),
)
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
        :key="example.key"
        :class="$style.listItem"
      >
        <UiCard :class="$style.card">
          <div :class="$style.exampleHeader">
            <span :class="$style.exampleNumber">
              {{ String(index + 1).padStart(2, '0') }}
            </span>

            <div :class="$style.tags">
              <UiTag
                v-if="example.formKey && formStructures.get(example.formKey)"
                size="small"
                lang="ja"
              >
                {{ formStructures.get(example.formKey) }}
              </UiTag>

              <UiTag size="small">
                {{ FORMALITY_LABELS[example.formality] }}
              </UiTag>
            </div>
          </div>

          <div :class="$style.exampleMain">
            <p
              :class="$style.japanese"
              lang="ja"
            >
              <template
                v-for="(segment, segmentIndex) in parseFurigana(example.furigana ?? example.japanese)"
                :key="segmentIndex"
              >
                <ruby v-if="segment.reading">
                  {{ segment.text }}<rt>{{ segment.reading }}</rt>
                </ruby>
                <template v-else>
                  {{ segment.text }}
                </template>
              </template>
            </p>

            <p :class="$style.translation">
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
  color: $color-text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: .6rem;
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
  line-height: 2;
  overflow-wrap: anywhere;

  rt {
    color: $color-text-muted;
    font-size: .5em;
    font-weight: 400;
  }

  @include respond-to(mobile) {
    font-size: 1.8rem;
  }
}

.translation {
  font-size: 1.5rem;
  line-height: 1.6;
}

.context {
  padding-top: 1rem;
  border-top: .1rem solid $color-border;
  color: $color-text-secondary;
  font-size: 1.3rem;
  line-height: 1.6;
}
</style>
