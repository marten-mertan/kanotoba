<script setup lang="ts">
defineProps<{
  item: GrammarDetailData
}>()
</script>

<template>
  <article :class="$style.GrammarContent">
    <GrammarItemSummary :item="item" />

    <div :class="$style.contentGrid">
      <div :class="$style.mainColumn">
        <GrammarItemExplanation :item="item" />
        <GrammarItemFormation :forms="item.forms" />
        <GrammarItemExamples
          :examples="item.examples"
          :forms="item.forms"
        />
      </div>

      <aside :class="$style.sideColumn">
        <GrammarItemSenses :senses="item.senses" />
        <GrammarItemNotes :item="item" />
        <GrammarItemRelated :items="item.related" />
      </aside>
    </div>

    <GrammarItemSources :sources="item.sources" />
  </article>
</template>

<style lang="scss" module>
.GrammarContent {
  display: flex;
  flex-direction: column;
  gap: 2.4rem;
  width: 100%;
}

.contentGrid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(26rem, .9fr);
  align-items: start;
  gap: 2.4rem;

  @include respond-to(tablet) {
    grid-template-columns: 1fr;
  }
}

.mainColumn,
.sideColumn {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2.4rem;
}
</style>
