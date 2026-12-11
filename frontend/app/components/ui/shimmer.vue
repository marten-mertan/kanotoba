<script setup lang="ts">
const props = withDefaults(defineProps<{
  variant?: 'block' | 'overlay'
  shape?: 'rectangle' | 'pill' | 'circle'
  width?: string
  height?: string
}>(), {
  variant: 'block',
  shape: 'rectangle',
  width: '100%',
  height: '1rem',
})

const shimmerStyle = computed(() => {
  if (props.variant === 'overlay') {
    return undefined
  }

  return {
    width: props.width,
    height: props.height,
  }
})
</script>

<template>
  <span
    :class="[
      $style.UiShimmer,
      $style[props.variant],
      props.variant === 'block' ? $style[props.shape] : null,
    ]"
    :style="shimmerStyle"
    aria-hidden="true"
  />
</template>

<style lang="scss" module>
.UiShimmer {
  overflow: hidden;

  &::after {
    position: absolute;
    inset: 0;
    content: '';
    background: linear-gradient(
      105deg,
      transparent 30%,
      $color-surface-shimmer 48%,
      transparent 66%
    );
    transform: translateX(-100%);
    animation: shimmer 1.6s ease-in-out infinite;
    will-change: transform;
  }
}

.block {
  position: relative;
  display: block;
  flex: 0 0 auto;
  background-color: $color-border;
}

.overlay {
  position: absolute;
  z-index: 2;
  inset: 0;
  background-color: $color-paper-overlay;
  pointer-events: none;
}

.rectangle {
  border-radius: .4rem;
}

.pill {
  border-radius: 99.9rem;
}

.circle {
  border-radius: 50%;
}

@keyframes shimmer {
  100% {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .Shimmer::after {
    animation: none;
    transform: translateX(0);
    opacity: .35;
  }
}
</style>
