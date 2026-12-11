<template>
  <UiCard :class="$style.GrammarCardSkeleton">
    <div :class="$style.header">
      <div :class="$style.patternInfo">
        <UiShimmer
          width="9rem"
          height="2.8rem"
        />
        <UiShimmer
          width="5.8rem"
          height="1rem"
        />
      </div>

      <UiShimmer
        width="3.8rem"
        height="2.2rem"
        shape="pill"
      />
    </div>

    <div :class="$style.content">
      <UiShimmer
        width="76%"
        height="1.6rem"
      />

      <div :class="$style.explanation">
        <UiShimmer height="1rem" />
        <UiShimmer
          width="92%"
          height="1rem"
        />
        <UiShimmer
          width="68%"
          height="1rem"
        />
      </div>
    </div>

    <div :class="$style.metadata">
      <UiShimmer
        width="48%"
        height="1.2rem"
      />
      <UiShimmer
        width="64%"
        height="1.2rem"
      />
    </div>

    <div :class="$style.tags">
      <UiShimmer
        width="5.8rem"
        height="2rem"
        shape="pill"
      />
      <UiShimmer
        width="6.6rem"
        height="2rem"
        shape="pill"
      />
      <UiShimmer
        width="5.2rem"
        height="2rem"
        shape="pill"
      />
    </div>
  </UiCard>
</template>

<style lang="scss" module>
.GrammarCardSkeleton {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  min-width: 0;
  height: 100%;
  min-height: 28rem;
  padding: 2rem;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.6rem;
}

.patternInfo {
  display: flex;
  flex-direction: column;
  gap: .8rem;
  min-width: 0;
  flex: 1;
}

.content {
  display: flex;
  flex-direction: column;
  gap: .8rem;
}

.explanation {
  display: flex;
  flex-direction: column;
  gap: .7rem;
}

.metadata {
  display: flex;
  flex-direction: column;
  gap: .6rem;
  margin-top: auto;
  padding-top: 1.2rem;
  border-top: .1rem solid $color-border;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: .6rem;
}
</style>
