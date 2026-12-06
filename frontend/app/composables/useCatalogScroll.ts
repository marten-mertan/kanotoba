import { nextTick, ref } from 'vue'

/**
 * Exposes explicit scrolling to catalog results.
 *
 * Scrolling is intentionally imperative: catalog query changes can come from
 * filter editing, applying filters, browser history, URL normalization, or
 * pagination. Only the pagination interaction should move the viewport.
 */
export function useCatalogScroll() {
  const target = ref<HTMLElement | null>(null)

  async function scrollToResults(): Promise<void> {
    await nextTick()

    const element = target.value

    if (!element) {
      return
    }

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    element.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  return {
    target,
    scrollToResults,
  }
}
