<script setup lang="ts">

</script>

<template>
  <nav
    :class="$style.HeaderMenu"
    aria-label="Primary navigation"
  >
    <NuxtLink
      to="/grammar/"
      :class="$style.link"
    >
      Grammar
    </NuxtLink>
    <NuxtLink
      to="/kanji/"
      :class="$style.link"
    >
      Kanji
    </NuxtLink>
    <NuxtLink
      to="/ui/"
      :class="$style.link"
    >
      UI
    </NuxtLink>
  </nav>
</template>

<style lang="scss" module>
  .HeaderMenu {
    display: flex;
    align-items: center;
    gap: 2.4rem;

    @include respond-to(mobile) {
      display: none;
    }
  }

  .link {
    font-size: 1.4rem;
    font-weight: 600;
    border-bottom: .1rem solid transparent;
    padding: .4rem 0;
    transition: border-bottom $default-transition;

    &:hover {
      border-bottom: .1rem solid $color-text-primary;
    }
  }
</style>
