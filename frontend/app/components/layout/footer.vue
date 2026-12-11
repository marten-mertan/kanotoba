<script setup lang="ts">

</script>

<template>
  <footer :class="$style.Footer">
    <UiContainer :class="$style.wrapper">
      created by
      <NuxtLink
        :class="$style.link"
        target="_blank"
        to="https://github.com/marten-mertan"
      >
        Mertan
      </NuxtLink>
    </UiContainer>
  </footer>
</template>

<style lang="scss" module>
  .Footer {
    position: relative;
    z-index: 10;
    background: $color-surface;
    border-top: .1rem solid $color-border;
  }

  .wrapper {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    height: $footer-h;
    color: $color-text-secondary;
    font-size: 1.2rem;
    font-weight: 300;
    letter-spacing: .2rem;
  }

  .link {
    color: $color-accent;
    font-size: 1.2rem;
    font-weight: 600;
    letter-spacing: .2rem;
    margin-left: .6rem;
  }
</style>
