import { nextTick, ref, watch, type ComputedRef } from 'vue'

/**
 * Scrolls to the catalog results when the route-backed query changes.
 * Call enable() after the initial catalog request so opening a deep link
 * does not cause an unexpected scroll.
 */
export function useCatalogScroll(queryKey: ComputedRef<string>) {
  const target = ref<HTMLElement | null>(null)
  let isEnabled = false
  let scrollSequence = 0

  watch(queryKey, async (currentKey, previousKey) => {
    if (!isEnabled || currentKey === previousKey) {
      return
    }

    const currentSequence = ++scrollSequence

    await nextTick()

    if (currentSequence !== scrollSequence || !target.value) {
      return
    }

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    target.value.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }, { flush: 'post' })

  function enable(): void {
    isEnabled = true
  }

  return {
    target,
    enable,
  }
}
