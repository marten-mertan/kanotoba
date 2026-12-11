<script setup lang="ts">

</script>

<template>
  <header :class="$style.Header">
    <UiContainer :class="$style.wrapper">
      <div :class="$style.title">
        <NuxtLink
          to="/"
          :class="$style.link"
        >
          KANOTOBA
        </NuxtLink>
      </div>
      <LayoutHeaderMenu />
    </UiContainer>
  </header>
</template>

<style lang="scss" module>
  .Header {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 100;
    width: 100%;
    background: $color-paper-glass;
    border-bottom: .2rem solid $color-ink;
    backdrop-filter: blur(1.2rem);
  }

  .wrapper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    height: $header-h;
    padding-top: 1.8rem;
    padding-bottom: 1.8rem;

    @include respond-to(mobile) {
      height: $header-h-m;
      padding-top: 0;
      padding-bottom: 0;
    }
  }

  .link {
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
    text-transform: uppercase;
  }
</style>
