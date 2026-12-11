<template>
  <article :class="$style.KanjiItemSkeleton">
    <UiCard :class="$style.summary">
      <div :class="$style.characterSkeleton">
        <UiShimmer
          width="100%"
          height="100%"
        />
      </div>
      <div :class="$style.summaryContent">
        <UiShimmer
          width="7rem"
          height="1.2rem"
        />
        <UiShimmer
          width="65%"
          height="2.4rem"
        />
        <UiShimmer
          width="8rem"
          height="2.4rem"
          shape="pill"
        />
      </div>
      <div :class="$style.strokeSkeleton">
        <UiShimmer
          width="100%"
          height="100%"
        />
      </div>
    </UiCard>

    <section :class="$style.section">
      <UiShimmer
        width="9rem"
        height="1.8rem"
      />
      <div :class="$style.readings">
        <UiCard
          v-for="item in 2"
          :key="`reading-${item}`"
          :class="$style.readingCard"
        >
          <UiShimmer
            width="5rem"
            height="1.2rem"
          />
          <div :class="$style.tags">
            <UiShimmer
              width="4rem"
              height="2.4rem"
              shape="pill"
            />
            <UiShimmer
              width="5rem"
              height="2.4rem"
              shape="pill"
            />
          </div>
        </UiCard>
      </div>
    </section>

    <section :class="$style.section">
      <UiShimmer
        width="8rem"
        height="1.8rem"
      />
      <div :class="$style.examples">
        <div
          v-for="item in 3"
          :key="`example-${item}`"
          :class="$style.example"
        >
          <UiShimmer
            width="9rem"
            height="1.8rem"
          />
          <UiShimmer
            width="42%"
            height="1.2rem"
          />
        </div>
      </div>
    </section>
  </article>
</template>

<style lang="scss" module>
.KanjiItemSkeleton {
  display: flex;
  flex-direction: column;
  gap: 2.4rem;
  width: 100%;
}

.summary {
  display: grid;
  grid-template-columns: 12rem minmax(0, 1fr) 8rem;
  align-items: center;
  gap: 2.4rem;
  min-height: 17rem;
  padding: 2.4rem;

  @include respond-to(mobile) {
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: 1.6rem;
    padding: 1.6rem;
  }
}

.characterSkeleton {
  width: 12rem;
  height: 12rem;

  @include respond-to(mobile) {
    grid-row: 1 / span 2;
    width: 7rem;
    height: 7rem;
  }
}

.strokeSkeleton {
  width: 8rem;
  height: 8rem;

  @include respond-to(mobile) {
    grid-column: 2;
    height: 2rem;
  }
}

.summaryContent {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.2rem;
  min-width: 0;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.readings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.2rem;

  @include respond-to(mobile) {
    grid-template-columns: 1fr;
  }
}

.readingCard {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
  padding: 1.6rem;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: .8rem;
}

.examples {
  display: flex;
  flex-direction: column;
}

.example {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.6rem;
  padding: 1.2rem 0;
  border-top: .1rem solid $color-border;

  @include respond-to(mobile) {
    align-items: flex-start;
    flex-direction: column;
    gap: .8rem;
  }
}
</style>
