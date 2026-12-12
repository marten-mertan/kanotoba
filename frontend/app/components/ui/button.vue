<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineOptions({ inheritAttrs: false })

const $style = useCssModule()

const props = withDefaults(defineProps<{
  tag?: string | Component
  type?: 'button' | 'submit' | 'reset'
  variant?: 'primary' | 'secondary' | 'danger' | 'outline'
  size?: 'small' | 'medium' | 'large'
  to?: RouteLocationRaw
  disabled?: boolean
  raised?: boolean
}>(), {
  tag: 'button',
  type: 'button',
  variant: 'primary',
  size: 'medium',
})

const nuxtLinkComponent = resolveComponent('NuxtLink')

const component = computed(() => (
  props.to ? nuxtLinkComponent : props.tag
))

const isNativeButton = computed(() => (
  !props.to && props.tag === 'button'
))

const componentProps = computed(() => {
  if (props.to) {
    return { to: props.to }
  }

  if (isNativeButton.value) {
    return {
      type: props.type,
      disabled: props.disabled,
    }
  }

  return {}
})

const accessibilityAttrs = computed(() => {
  if (!props.disabled || isNativeButton.value) {
    return {}
  }

  return {
    'aria-disabled': 'true',
    'tabindex': -1,
  }
})

const classList = computed(() => [
  $style[`_${props.variant}`],
  $style[`_${props.size}`],
  {
    [$style._raised]: props.raised,
    [$style._disabled]: props.disabled,
  },
])
</script>

<template>
  <component
    :is="component"
    v-bind="{ ...$attrs, ...componentProps, ...accessibilityAttrs }"
    :class="[$style.UiButton, classList]"
  >
    <slot />
  </component>
</template>

<style lang="scss" module>
.UiButton {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: $border-width-strong solid currentcolor;
  border-radius: $border-radius-none;
  font-family: $font-family-sans;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: .1rem;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  pointer-events: auto;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transform: translateZ(0);
  transition:
    color $default-transition,
    background-color $default-transition,
    border-color $default-transition,
    box-shadow .25s $ease-editorial,
    transform .25s $ease-editorial;

  &:focus-visible {
    outline: .3rem solid $color-shu;
    outline-offset: .4rem;
  }

  &:disabled,
  &[aria-disabled='true'],
  &._disabled {
    cursor: not-allowed;
    opacity: .5;
    pointer-events: none;
  }

  &._primary {
    border-color: $color-ink;
    background: $color-ink;
    color: $color-paper;

    &:hover {
      border-color: $color-shu-ink;
      background: $color-shu-ink;
    }
  }

  &._secondary {
    border-color: $color-ink;
    background: transparent;
    color: $color-ink;

    &:hover {
      background: $color-surface-muted;
    }
  }

  &._danger {
    border-color: $color-danger;
    background: $color-danger;
    color: $color-paper;

    &:hover {
      border-color: $color-danger-hover;
      background: $color-danger-hover;
    }
  }

  &._outline {
    border-color: currentcolor;
    background: transparent;
    color: inherit;

    &:hover {
      border-color: $color-ink;
      background: $color-ink;
      color: $color-paper;
    }
  }

  &._small {
    padding: 1rem 1.6rem;
    font-size: 1.2rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  &._medium {
    padding: 1.2rem 2rem;
    font-size: 1.3rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  &._large {
    padding: 1.6rem 2.4rem;
    font-size: 1.3rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  &._raised {
    &:hover {
      transform: translate(.3rem, .3rem);
    }
  }

  &._raised._primary {
    box-shadow: .5rem .5rem 0 $color-shu;

    &:hover {
      box-shadow: .2rem .2rem 0 $color-shu;
      background: $color-ink;
      border-color: $color-ink;
      color: $color-paper;
    }
  }

  &._raised._secondary {
    box-shadow: .5rem .5rem 0 $color-ink;

    &:hover {
      box-shadow: .2rem .2rem 0 $color-ink;
      background: transparent;
      color: $color-ink;
    }
  }

  &._disabled {
    box-shadow: none;
    transform: none;
  }
}
</style>
