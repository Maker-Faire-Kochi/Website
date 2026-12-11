<script setup lang="ts">
/**
 * The map's list panel. Wide screens (>= 60rem): a docked column beside the map. Phones and tablets:
 * a bottom sheet over the map with three snap heights (peek / half / full), dragged by its handle
 * (velocity-aware snap), tapped or arrow-keyed through the snaps, or set by the List / Map toggle.
 * It reports how much of the map it covers (`cover`, stage px) so flights keep targets above it.
 */
type Snap = 'peek' | 'half' | 'full'

const emit = defineEmits<{ cover: [px: number], snap: [snap: Snap] }>()

const { state: motion } = useMotion()
const root = ref<HTMLElement | null>(null)
const head = ref<HTMLElement | null>(null)
const snap = ref<Snap>('peek')
const docked = ref(true)
const dragging = ref(false)
let shellH = 0
let sheetH = 0
let visible = 0
let mq: MediaQueryList | undefined
let ro: ResizeObserver | undefined

function heights() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const peek = Math.min(sheetH, (head.value?.offsetHeight ?? 0) + 0.25 * rem)
  return { peek, half: Math.max(peek, Math.round(shellH * 0.52)), full: sheetH }
}
function apply(px: number, animate: boolean) {
  const el = root.value
  if (!el || docked.value) return
  visible = Math.max(0, Math.min(sheetH, px))
  el.style.transition = animate && motion.value === 'running' ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none'
  el.style.transform = `translate3d(0, ${(sheetH - visible).toFixed(1)}px, 0)`
}
function setSnap(s: Snap, animate = true) {
  snap.value = s
  emit('snap', s)
  if (docked.value) return
  apply(heights()[s], animate)
  emit('cover', heights()[s])
}
function measure() {
  const el = root.value
  if (!el) return
  docked.value = !!mq?.matches
  if (docked.value) {
    el.style.transform = ''
    el.style.transition = ''
    emit('cover', 0)
    return
  }
  shellH = el.parentElement?.clientHeight ?? 0
  sheetH = el.offsetHeight
  setSnap(snap.value, false)
}

// ---------- drag ----------
let drag: { id: number, y0: number, v0: number, samples: { t: number, y: number }[], moved: boolean } | null = null
function onDown(e: PointerEvent) {
  if (docked.value || (e.pointerType === 'mouse' && e.button !== 0)) return
  drag = { id: e.pointerId, y0: e.clientY, v0: visible, samples: [{ t: performance.now(), y: e.clientY }], moved: false }
}
function onMove(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const dy = e.clientY - drag.y0
  if (!drag.moved) {
    if (Math.abs(dy) < 6) return
    drag.moved = true
    dragging.value = true
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId)
    }
    catch {}
  }
  const now = performance.now()
  drag.samples.push({ t: now, y: e.clientY })
  while (drag.samples.length > 2 && now - drag.samples[0]!.t > 100) drag.samples.shift()
  apply(drag.v0 - dy, false)
}
function onUp(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const d = drag
  drag = null
  if (!d.moved) return
  dragging.value = false
  suppressClick = true
  const first = d.samples[0]!
  const last = d.samples[d.samples.length - 1]!
  const v = (last.y - first.y) / Math.max(1, last.t - first.t) // px/ms, + is downward
  const h = heights()
  const order: Snap[] = ['peek', 'half', 'full']
  let target: Snap
  // A flick goes to the next snap in its direction; a slow release goes to the nearest one.
  if (Math.abs(v) > 0.45) {
    target = v > 0
      ? [...order].reverse().find(s => h[s] < visible - 1) ?? 'peek'
      : order.find(s => h[s] > visible + 1) ?? 'full'
  }
  else {
    target = order.reduce((best, s) => Math.abs(h[s] - visible) < Math.abs(h[best] - visible) ? s : best, 'peek' as Snap)
  }
  setSnap(target)
}
let suppressClick = false
function onHandleClick() {
  if (suppressClick) {
    suppressClick = false
    return
  }
  setSnap(snap.value === 'peek' ? 'half' : snap.value === 'half' ? 'full' : 'peek')
}
function onHandleKey(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    setSnap(snap.value === 'peek' ? 'half' : 'full')
  }
  else if (e.key === 'ArrowDown') {
    e.preventDefault()
    setSnap(snap.value === 'full' ? 'half' : 'peek')
  }
}
/** Tabbing into the hidden part of a peeking sheet opens it, so focus is never under the fold. */
function onFocusIn(e: FocusEvent) {
  if (docked.value || snap.value !== 'peek') return
  if (head.value?.contains(e.target as Node)) return
  setSnap('half')
}

onMounted(() => {
  mq = matchMedia('(min-width: 60rem)')
  mq.addEventListener('change', measure)
  ro = new ResizeObserver(() => measure())
  if (root.value?.parentElement) ro.observe(root.value.parentElement)
  if (head.value) ro.observe(head.value)
  measure()
})
onBeforeUnmount(() => {
  mq?.removeEventListener('change', measure)
  ro?.disconnect()
})
defineExpose({ setSnap, snap, docked })
</script>

<template>
  <aside ref="root" class="map-sheet" :class="[`is-${snap}`, { 'is-dragging': dragging }]" aria-label="Events in view" @focusin="onFocusIn">
    <div ref="head" class="sheet-head">
      <button type="button" class="grip" :aria-label="snap === 'full' ? 'Shrink the list' : 'Show more of the list'"
        aria-controls="map-sheet-body" :aria-expanded="snap !== 'peek'"
        @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
        @click="onHandleClick" @keydown="onHandleKey">
        <span class="grip-bar" aria-hidden="true" />
      </button>
      <slot name="head" :snap="snap" :set-snap="setSnap" />
    </div>
    <div id="map-sheet-body" class="sheet-body">
      <slot />
    </div>
  </aside>
</template>

<style scoped>
.map-sheet {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--pn-enamel);
  border: 0.1875rem solid var(--pn-ink);
  container-type: inline-size;
}
.sheet-head { flex: none; display: grid; gap: 0.6rem; padding: 0 0.875rem 0.75rem; border-bottom: 0.0625rem solid var(--color-hairline); }
.sheet-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0.875rem; }
.grip { display: none; }

/* Docked beside the map. */
@media (min-width: 60rem) {
  .map-sheet { height: var(--map-h); box-shadow: 0.4rem 0.4rem 0 var(--pn-ink); }
  .sheet-head { padding-top: 0.875rem; }
}

/* A bottom sheet over the map. */
@media (max-width: 59.999rem) {
  .map-sheet {
    position: absolute;
    z-index: 4;
    left: 0;
    right: 0;
    bottom: 0;
    height: calc(var(--map-h) - 2.75rem);
    border-bottom: 0;
    border-left: 0;
    border-right: 0;
    box-shadow: 0 -0.25rem 0 rgba(10, 10, 20, 0.18);
    /* Before JS measures: peek. */
    transform: translate3d(0, calc(100% - 9.5rem), 0);
    will-change: transform;
  }
  .grip {
    display: grid;
    place-items: center;
    width: calc(100% + 1.75rem);
    height: 2.75rem;
    margin: 0 -0.875rem;
    padding: 0;
    border: 0;
    background: none;
    cursor: grab;
    touch-action: none;
  }
  .is-dragging .grip { cursor: grabbing; }
  .grip-bar { width: 3rem; height: 0.3125rem; border-radius: 0.2rem; background: var(--pn-ink); }
  .grip:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: -0.1875rem; }
  .sheet-head { gap: 0.5rem; }
  .is-peek .sheet-body { overflow: hidden; }
}
</style>
