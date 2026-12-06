<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  to: RouteLocationRaw
}>(), {
})
</script>

<template>
  <NuxtLink
    :to="props.to"
    :class="$style.LayoutBack"
  >
    ← <slot />
  </NuxtLink>
</template>

<style lang="scss" module>
.LayoutBack {
  display: inline-block;
  margin-bottom: 2.4rem;
  color: $text-secondary;
  font-size: 1.4rem;
  text-decoration: none;

  &:hover {
    color: $text-primary;
    text-decoration: underline;
  }
}
</style>
