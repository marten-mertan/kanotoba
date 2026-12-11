<script setup lang="ts">
type ContainerElement = 'div' | 'main' | 'section' | 'article' | 'header' | 'footer'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  as?: ContainerElement
}>(), {
  as: 'div',
})
</script>

<template>
  <component
    :is="props.as"
    v-bind="$attrs"
    :class="$style.UiContainer"
  >
    <slot />
  </component>
</template>

<style lang="scss" module>
.UiContainer {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding-inline: $layout-gutter-x;

  @include respond-to(tablet) {
    padding-inline: $layout-gutter-x-tablet;
  }

  @include respond-to(mobile) {
    padding-inline: $layout-gutter-x-mobile;
  }
}
</style>
