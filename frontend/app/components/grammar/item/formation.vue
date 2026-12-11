<script setup lang="ts">
defineProps<{
  forms: GrammarFormData[]
}>()

const FORMALITY_LABELS: Record<Formality, string> = {
  very_casual: 'Very casual',
  casual: 'Casual',
  neutral: 'Neutral',
  polite: 'Polite',
  formal: 'Formal',
}
</script>

<template>
  <section
    v-if="forms.length"
    :class="$style.GrammarItemFormation"
  >
    <h2 :class="$style.title">
      How to form it
    </h2>

    <div :class="$style.formList">
      <div
        v-for="form in forms"
        :key="form.key"
        :class="$style.formCard"
      >
        <span :class="$style.formLabel">
          {{ FORMALITY_LABELS[form.formality] }}
        </span>

        <p
          :class="$style.structure"
          lang="ja"
        >
          {{ form.structure }}
        </p>

        <p
          v-if="form.attachesToEn"
          :class="$style.attaches"
        >
          Attaches to: {{ form.attachesToEn }}
        </p>

        <p :class="$style.formText">
          {{ form.ruleEn }}
        </p>

        <p
          v-if="form.noteEn"
          :class="$style.note"
        >
          {{ form.noteEn }}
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
  border: .1rem solid $color-border;
  border-radius: .8rem;
  background-color: $color-surface-muted;
}

.formLabel {
  color: $color-text-muted;
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: .03em;
  text-transform: uppercase;
}

.structure {
  font-size: 1.8rem;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.attaches,
.note {
  color: $color-text-muted;
  font-size: 1.3rem;
  line-height: 1.6;
}

.formText {
  font-size: 1.4rem;
  line-height: 1.65;
}
</style>
