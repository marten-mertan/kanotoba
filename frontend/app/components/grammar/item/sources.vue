<script setup lang="ts">
const props = defineProps<{
  sources: GrammarSourceData[]
}>()

type GroupedSource = GrammarSourceData & {
  attributions: string[]
  modificationNotes: string[]
}

const groupedSources = computed<GroupedSource[]>(() => {
  const grouped = new Map<string, GroupedSource>()

  for (const source of props.sources) {
    const key = [
      source.name,
      source.url || '',
      source.version || '',
      source.relationship || '',
      source.license || '',
    ].join('|')

    const existing = grouped.get(key)
    if (existing) {
      if (source.attribution && !existing.attributions.includes(source.attribution)) {
        existing.attributions.push(source.attribution)
      }
      if (source.modifications && !existing.modificationNotes.includes(source.modifications)) {
        existing.modificationNotes.push(source.modifications)
      }
      continue
    }

    grouped.set(key, {
      ...source,
      attributions: source.attribution ? [source.attribution] : [],
      modificationNotes: source.modifications ? [source.modifications] : [],
    })
  }

  return [...grouped.values()]
})

function relationshipLabel(value: string | null): string {
  const labels: Record<string, string> = {
    original: 'Original Kanotoba content',
    reference_consulted: 'Reference consulted',
    adapted: 'Adapted content',
    derived: 'Derived content',
  }

  if (!value) return ''
  return labels[value] || value.replaceAll('_', ' ').replace(/\b\w/gu, letter => letter.toLocaleUpperCase())
}
</script>

<template>
  <section
    v-if="groupedSources.length"
    :class="$style.GrammarItemSources"
  >
    <details :class="$style.details">
      <summary :class="$style.summary">
        <span>Sources & attribution</span>
        <span :class="$style.count">
          {{ groupedSources.length }}
        </span>
      </summary>

      <div :class="$style.list">
        <UiCard
          v-for="(source, index) in groupedSources"
          :key="`${source.name}-${source.url || index}`"
          :class="$style.card"
        >
          <div :class="$style.sourceHeader">
            <h3 :class="$style.name">
              <a
                v-if="source.url"
                :href="source.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ source.name }}
              </a>
              <span v-else>{{ source.name }}</span>
            </h3>
            <span
              v-if="source.relationship"
              :class="$style.relationship"
            >
              {{ relationshipLabel(source.relationship) }}
            </span>
          </div>

          <p
            v-if="source.version"
            :class="$style.metadata"
          >
            Version: {{ source.version }}
          </p>

          <p
            v-if="source.license"
            :class="$style.metadata"
          >
            License:
            <a
              v-if="source.licenseUrl"
              :href="source.licenseUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ source.license }}
            </a>
            <span v-else>{{ source.license }}</span>
          </p>

          <p
            v-for="attribution in source.attributions"
            :key="attribution"
            :class="$style.text"
          >
            {{ attribution }}
          </p>

          <div
            v-if="source.modificationNotes.length"
            :class="$style.modifications"
          >
            <span :class="$style.metadataLabel">How the source was used</span>
            <ul :class="$style.modificationList">
              <li
                v-for="modification in source.modificationNotes"
                :key="modification"
                :class="$style.text"
              >
                {{ modification }}
              </li>
            </ul>
          </div>

          <p
            v-if="source.sourceRecordRef"
            :class="$style.metadata"
          >
            Source record: {{ source.sourceRecordRef }}
          </p>
        </UiCard>
      </div>
    </details>
  </section>
</template>

<style lang="scss" module>
.GrammarItemSources {
  border-top: .1rem solid $color-border;
  padding-top: 1.6rem;
}

.details {
  min-width: 0;
}

.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  cursor: pointer;
  font-size: 1.4rem;
  font-weight: 600;
  list-style-position: inside;
}

.count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.4rem;
  min-height: 2.4rem;
  padding: .2rem .7rem;
  border: .1rem solid $color-border;
  border-radius: .6rem;
  color: $color-text-secondary;
  font-size: 1.2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1.2rem;

  @include respond-to(tablet) {
    grid-template-columns: 1fr;
  }
}

.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: .6rem;
  min-width: 0;
  padding: 1.6rem;
}

.sourceHeader {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: .6rem 1rem;
  width: 100%;
}

.name {
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.relationship,
.metadataLabel {
  color: $color-text-muted;
  font-size: 1.2rem;
  font-weight: 600;
}

.metadata,
.text {
  font-size: 1.3rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.metadata {
  color: $color-text-secondary;
}

.modifications {
  display: flex;
  flex-direction: column;
  gap: .4rem;
  margin-top: .2rem;
}

.modificationList {
  display: flex;
  flex-direction: column;
  gap: .4rem;
  padding-left: 1.8rem;
}
</style>
