import type { ObjectDirective } from 'vue'

/** A week's name is typed by an organizer and may hold a long word: a .px-head takes whole pixels off until it fits its box. */
export function fitWord(el: HTMLElement) {
  const box = el.parentElement
  if (!box || !el.getClientRects().length) return
  el.style.removeProperty('--p'); el.style.overflowWrap = el.style.hyphens = el.style.letterSpacing = ''
  const room = () => box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight) - parseFloat(getComputedStyle(box).borderRightWidth)
  let p = Math.round(parseFloat(getComputedStyle(el).fontSize) / 18.6667)
  const wide = () => el.getBoundingClientRect().left + el.scrollWidth > room() + 1 || el.scrollWidth > el.clientWidth + 1
  while (p > 2 && wide()) el.style.setProperty('--p', --p + 'px')
  if (wide()) el.style.letterSpacing = '-1px'
  if (wide()) { el.style.hyphens = 'auto'; el.style.overflowWrap = 'anywhere' } // the smallest size is still too wide: break the word
}
const watching = new WeakMap<HTMLElement, ResizeObserver>()
export const vFitWord: ObjectDirective<HTMLElement> = {
  mounted(el) {
    let w = -1
    const seen = new ResizeObserver(() => { const now = el.parentElement?.clientWidth ?? 0; if (now !== w) { w = now; fitWord(el) } })
    seen.observe(el.parentElement!); watching.set(el, seen)
    void document.fonts.ready.then(() => fitWord(el))
  },
  updated: fitWord,
  unmounted(el) { watching.get(el)?.disconnect() },
  getSSRProps: () => ({}),
}
