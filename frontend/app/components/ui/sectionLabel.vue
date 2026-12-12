<script setup lang="ts">
const $style = useCssModule()

const props = withDefaults(defineProps<{
  mark?: string
  variant?: 'primary' | 'secondary' | 'tertiary'
}>(), {
  variant: 'primary',
})

const classList = computed(() => [
  $style[`_${props.variant}`],
])
</script>

<template>
  <p :class="[$style.UiSectionLabel, classList]">
    <span
      v-if="mark"
      :class="$style.mark"
      lang="ja"
    >
      {{ mark }}
    </span>
    <slot />
  </p>
</template>

<style lang="scss" module>
.UiSectionLabel {
  display: flex;
  align-items: center;
  gap: 1.2rem;
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: .15rem;
  text-transform: uppercase;

  &._primary {
    .mark {
      background: $color-ink;
      color: $color-paper;
    }
  }

  &._secondary {
    .mark {
      background: $color-paper;
      color: $color-indigo;
    }
  }

  &._tertiary {
    .mark {
      background: $color-ink;
      color: $color-shu;
    }
  }
}

.mark {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  font-family: $font-family-jp;
  font-size: 2rem;
  letter-spacing: 0;
}
</style>
