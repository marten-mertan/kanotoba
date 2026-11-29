<script setup lang="ts">
const props = defineProps<{
  item: GrammarDetailData
}>()

function normalizeText(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const notes = computed(() => {
  const senseNuances = props.item.senses
    .map(sense => sense.nuanceEn?.trim())
    .filter((value): value is string => Boolean(value))

  const candidates = props.item.senses.length > 1
    ? [props.item.notesEn]
    : [props.item.notesEn, ...senseNuances]

  const senseNuanceKeys = new Set(senseNuances.map(normalizeText))
  const unique: string[] = []
  const seen = new Set<string>()

  for (const candidate of candidates) {
    const value = candidate?.trim()
    if (!value) continue

    const normalized = normalizeText(value)
    if (seen.has(normalized)) continue
    if (props.item.senses.length > 1 && senseNuanceKeys.has(normalized)) continue

    seen.add(normalized)
    unique.push(value)
  }

  return unique
})
</script>

<template>
  <section
    v-if="notes.length"
    :class="$style.GrammarItemNotes"
  >
    <h2 :class="$style.title">
      Usage notes
    </h2>

    <UiCard :class="$style.card">
      <p
        v-for="(note, index) in notes"
        :key="index"
        :class="$style.text"
      >
        {{ note }}
      </p>
    </UiCard>
  </section>
</template>

<style lang="scss" module>
.GrammarItemNotes {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.6rem;
}

.text {
  font-size: 1.4rem;
  line-height: 1.7;
  white-space: pre-line;
}
</style>
