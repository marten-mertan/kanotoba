<script setup lang="ts">
const props = defineProps<{
  item: GrammarDetailData
}>()

const readingLabel = computed(() => {
  if (props.item.reading && props.item.reading !== props.item.pattern) {
    return props.item.reading
  }

  return ''
})

const jlptBasisLabel = computed(() => {
  if (props.item.jlptLevelBasis === 'community_estimate_not_official') {
    return 'Community estimate · not an official JLPT classification'
  }

  return ''
})

function formatStatus(value: string): string {
  const labels: Record<string, string> = {
    ai_drafted: 'AI drafted',
    editorially_reviewed: 'Editorially reviewed',
    native_reviewed: 'Native reviewed',
    published: 'Published',
    draft: 'Draft',
    archived: 'Archived',
  }

  return labels[value] || value.replaceAll('_', ' ')
}
</script>

<template>
  <div :class="$style.GrammarItemSummary">
    <div
      v-if="item.previewMode"
      :class="$style.previewNotice"
      role="status"
    >
      <div :class="$style.previewCopy">
        <strong :class="$style.previewTitle">Preview mode</strong>
        <span :class="$style.previewDescription">
          You are viewing this entry with preview access.
        </span>
      </div>

      <div :class="$style.previewStatuses">
        <span>Publication: {{ formatStatus(item.publicationStatus) }}</span>
        <span>Review: {{ formatStatus(item.editorialReviewStatus) }}</span>
      </div>
    </div>

    <UiCard :class="$style.hero">
      <div :class="$style.heroTop">
        <div :class="$style.patternInfo">
          <h1
            :class="$style.pattern"
            lang="ja"
          >
            {{ item.pattern }}
          </h1>

          <div
            v-if="readingLabel || item.romaji"
            :class="$style.reading"
          >
            <span
              v-if="readingLabel"
              lang="ja"
            >
              {{ readingLabel }}
            </span>
            <span
              v-if="readingLabel && item.romaji"
              :class="$style.readingSeparator"
            >
              ·
            </span>
            <span v-if="item.romaji">
              {{ item.romaji }}
            </span>
          </div>
        </div>

        <div :class="$style.primaryTags">
          <UiTag
            v-if="item.jlptLevel"
            size="small"
          >
            JLPT {{ item.jlptLevel }}
          </UiTag>
          <UiTag
            v-if="item.isCore"
            size="small"
          >
            Core grammar
          </UiTag>
        </div>
      </div>

      <p
        v-if="jlptBasisLabel"
        :class="$style.jlptBasis"
      >
        {{ jlptBasisLabel }}
      </p>

      <div :class="$style.meaningBlock">
        <span :class="$style.eyebrow">Meaning</span>
        <p :class="$style.meaning">
          {{ item.meaningEn }}
        </p>
      </div>

      <div
        v-if="item.category?.nameEn || item.registerLabelEn"
        :class="$style.details"
      >
        <div
          v-if="item.category?.nameEn"
          :class="$style.detailItem"
        >
          <span :class="$style.detailLabel">Category</span>
          <span :class="$style.detailValue">{{ item.category.nameEn }}</span>
        </div>

        <div
          v-if="item.registerLabelEn"
          :class="$style.detailItem"
        >
          <span :class="$style.detailLabel">Register</span>
          <span :class="$style.detailValue">{{ item.registerLabelEn }}</span>
        </div>
      </div>

      <div
        v-if="item.tagLabels?.length"
        :class="$style.tags"
        aria-label="Topics"
      >
        <UiTag
          v-for="tag in item.tagLabels"
          :key="tag.slug"
          size="small"
        >
          {{ tag.label_en }}
        </UiTag>
      </div>
    </UiCard>
  </div>
</template>

<style lang="scss" module>
.GrammarItemSummary {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.previewNotice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem 2rem;
  padding: 1.2rem 1.6rem;
  border: .1rem solid $border;
  border-radius: .8rem;
  background-color: $bg-tertiary;
}

.previewCopy {
  display: flex;
  flex-direction: column;
  gap: .2rem;
}

.previewTitle {
  font-size: 1.3rem;
  font-weight: 700;
}

.previewDescription,
.previewStatuses {
  color: $text-secondary;
  font-size: 1.2rem;
  line-height: 1.5;
}

.previewStatuses {
  display: flex;
  flex-wrap: wrap;
  gap: .4rem 1.2rem;
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 1.8rem;
  padding: 2.8rem;

  @include respond-to(mobile) {
    gap: 1.4rem;
    padding: 1.8rem;
  }
}

.heroTop {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 2rem;

  @include respond-to(mobile) {
    flex-direction: column;
    gap: 1rem;
  }
}

.patternInfo {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: .8rem;
}

.pattern {
  font-size: 4.4rem;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;

  @include respond-to(mobile) {
    font-size: 3.2rem;
  }
}

.reading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .6rem;
  color: $text-secondary;
  font-size: 1.4rem;
}

.readingSeparator {
  color: $text-muted;
}

.primaryTags {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  gap: .8rem;
}

.jlptBasis {
  margin-top: -.8rem;
  color: $text-muted;
  font-size: 1.2rem;
  line-height: 1.5;
}

.meaningBlock {
  padding-top: 1.6rem;
  border-top: .1rem solid $border;
}

.eyebrow,
.detailLabel {
  display: block;
  color: $text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: .04em;
  text-transform: uppercase;
}

.eyebrow {
  margin-bottom: .6rem;
}

.meaning {
  font-size: 2.2rem;
  font-weight: 600;
  line-height: 1.45;

  @include respond-to(mobile) {
    font-size: 1.9rem;
  }
}

.details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.2rem 2rem;

  @include respond-to(mobile) {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}

.detailItem {
  display: flex;
  flex-direction: column;
  gap: .4rem;
  min-width: 0;
}

.detailValue {
  font-size: 1.4rem;
  line-height: 1.5;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: .6rem;
  padding-top: 1.2rem;
  border-top: .1rem solid $border;
}
</style>
