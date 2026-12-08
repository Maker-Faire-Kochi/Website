import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

interface RevealOptions {
  selector?: string
  stagger?: string
}

const SCENE = '.scene-slot, .mwm-makey'

/**
 * One-shot, below-the-fold reveals. CSS owns the presentation of
 * data-reveal-state (pending / entered); untouched elements are visible.
 * Put data-reveal-stagger on a parent to number its reveal targets.
 */
export function useReveal(root: Readonly<Ref<HTMLElement | null>> | string, {
  selector = '[data-reveal]',
  stagger = '[data-reveal-stagger]',
}: RevealOptions = {}) {
  const { state: motion } = useMotion()
  const targets = new Set<HTMLElement>()
  let container: HTMLElement | null = null
  let observer: IntersectionObserver | undefined

  function settle(el: HTMLElement) {
    observer?.unobserve(el)
    el.removeAttribute('data-reveal-state')
    el.style.removeProperty('--reveal-i')
    targets.delete(el)
  }

  function showAll() {
    observer?.disconnect()
    observer = undefined
    for (const el of targets) settle(el)
  }

  function showFocused(event: FocusEvent) {
    // A keyboard or script can focus a target before its entrance finishes.
    for (const el of targets) {
      if (el.contains(event.target as Node)) settle(el)
    }
  }

  onMounted(() => {
    if (motion.value !== 'running' || typeof IntersectionObserver === 'undefined') return
    container = typeof root === 'string' ? document.querySelector<HTMLElement>(root) : root.value
    if (!container) return
    const fold = window.innerHeight
    const belowFold = [...container.querySelectorAll<HTMLElement>(selector)].filter(el =>
      !el.closest(SCENE) && !el.querySelector(SCENE)
      && !el.contains(document.activeElement) && el.getBoundingClientRect().top >= fold,
    )
    if (!belowFold.length) return

    observer = new IntersectionObserver((entries) => {
      if (motion.value !== 'running') return
      for (const { target, isIntersecting } of entries) {
        const el = target as HTMLElement
        if (!isIntersecting || !targets.has(el)) continue
        el.dataset.revealState = 'entered'
        observer?.unobserve(el)
      }
    }, { rootMargin: `0px 0px -${Math.round(fold * 0.08)}px 0px` })

    const indices = new Map<Element, number>()
    for (const el of belowFold) {
      const group = el.parentElement?.closest(stagger)
      if (group) {
        const index = indices.get(group) ?? 0
        el.style.setProperty('--reveal-i', String(index))
        indices.set(group, index + 1)
      }
      targets.add(el)
      el.dataset.revealState = 'pending'
      observer.observe(el)
    }
    container.addEventListener('focusin', showFocused)
  })

  watch(motion, (value) => {
    if (value !== 'running') showAll()
  }, { flush: 'sync' })

  onBeforeUnmount(() => {
    showAll()
    container?.removeEventListener('focusin', showFocused)
  })
}
