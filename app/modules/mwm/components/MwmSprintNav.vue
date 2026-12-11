<script lang="ts">
// The plate's last spot, kept across pages: the next page's nav starts it there and slides it
// to its own current link, so moving between sprint pages reads as one sliding indicator.
let lastPlate: { x: number, y: number, w: number } | null = null
</script>

<script setup lang="ts">
const links = [
  { to: '/makewithmakey/register', label: 'Register' },
  { to: '/makewithmakey/submit', label: 'Submit' },
  { to: '/makewithmakey/events', label: 'Events' },
  { to: '/makewithmakey/events/map', label: 'Map' },
  { to: '/makewithmakey/challenges/0', label: 'Challenges' },
  { to: '/makewithmakey/guide', label: 'Guide' },
  { to: '/makewithmakey/passport', label: 'Passport' },
  { to: '/makewithmakey/host', label: 'Host' },
]
const route = useRoute()
const onChallenge = computed(() => route.path.startsWith('/makewithmakey/challenges/'))
const onEvents = computed(() => route.path.startsWith('/makewithmakey/events/') && !route.path.startsWith('/makewithmakey/events/map'))
const nav = useTemplateRef<HTMLElement>('nav')

function revealCurrentLink() {
  const el = nav.value
  const active = el?.querySelector('[aria-current]')
  if (!el || !active || el.scrollWidth <= el.clientWidth) return
  const link = active.getBoundingClientRect()
  const bounds = el.getBoundingClientRect()
  el.scrollLeft += link.left - bounds.left + (link.width - bounds.width) / 2
}

/*
 * The plate: one bar under the current link's TEXT that slides (transform only) to a hovered or
 * focused link as a preview and back when the pointer leaves. Without JS each link keeps its own
 * underline; the current one's thicker underline hands over to the plate once it is placed.
 */
const { state: motion } = useMotion()
const plate = ref<{ x: number, y: number, w: number } | null>(null)
const sliding = ref(false)
let target: HTMLElement | null = null

function measure(link: Element) {
  const el = nav.value
  if (!el) return null
  const range = document.createRange()
  range.selectNodeContents(link)
  const text = range.getBoundingClientRect()
  const box = el.getBoundingClientRect()
  if (!text.width) return null
  return { x: text.left - box.left + el.scrollLeft, y: text.bottom - box.top + 2, w: text.width }
}

function placePlate() {
  const link = target ?? nav.value?.querySelector('[aria-current]')
  plate.value = link ? measure(link) : null
  if (plate.value) lastPlate = plate.value
}

function preview(event: Event) {
  const link = (event.target as Element).closest?.('a')
  if (!link || !nav.value?.contains(link)) return
  target = link as HTMLElement
  placePlate()
}

function settlePlate() {
  if (nav.value?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible')) {
    target = document.activeElement as HTMLElement
  }
  else target = null
  placePlate()
}

function onLayout() {
  revealCurrentLink()
  placePlate()
}

watch(() => route.path, () => { target = null; onLayout() }, { flush: 'post' })
// Also when the nav starts overflowing later (a rotation, a resize), not only on mount.
let observer: ResizeObserver | undefined
onMounted(() => {
  revealCurrentLink()
  const from = lastPlate
  placePlate()
  const to = plate.value
  if (motion.value === 'running' && from && to && (from.x !== to.x || from.y !== to.y || from.w !== to.w)) {
    // Start where the previous page's plate was, then let it travel.
    plate.value = from
    requestAnimationFrame(() => requestAnimationFrame(() => {
      sliding.value = true
      placePlate()
    }))
  }
  else sliding.value = true
  void document.fonts?.ready.then(placePlate)
  if (typeof ResizeObserver === 'undefined' || !nav.value) return
  observer = new ResizeObserver(onLayout)
  observer.observe(nav.value)
})
onBeforeUnmount(() => observer?.disconnect())
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })
</script>

<template>
  <div class="mwm-sprint-nav-box">
    <nav ref="nav" class="mwm-sprint-nav" :class="{ 'has-plate': plate, 'is-sliding': sliding }" aria-label="Make with Makey sprint"
      @pointerover="preview" @pointerleave="settlePlate" @focusin="preview" @focusout="settlePlate">
      <NuxtLink
        v-for="link in links" :key="link.to" :to="link.to"
        v-bind="(link.label === 'Challenges' && onChallenge) || (link.label === 'Events' && onEvents) ? { 'aria-current': 'location' } : {}"
      >{{ link.label }}</NuxtLink>
      <NuxtLink v-if="onChallenge" to="/makewithmakey/guide#document">Documentation</NuxtLink>
      <span v-if="plate" class="mwm-nav-plate" aria-hidden="true"
        :style="{ transform: `translate(${plate.x}px, ${plate.y}px) scaleX(${plate.w})` }" />
    </nav>
  </div>
</template>

<style>
.mwm-sprint-nav { position: relative; display: flex; flex-wrap: wrap; gap: 0 1rem; }
.mwm-sprint-nav a {
  display: inline-flex; align-items: center; min-height: max(44px, 2.75rem); color: inherit;
  text-decoration-thickness: 0.0625rem; text-underline-offset: 0.2em;
}
.mwm-sprint-nav a[aria-current] { color: var(--field-blue); text-decoration-thickness: 0.125rem; }

/* A 1px bar stretched to the text's width, so moving and resizing it is one composited transform. */
.mwm-nav-plate {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 0.1875rem;
  background: var(--field-blue);
  transform-origin: 0 0;
  pointer-events: none;
}
.mwm-sprint-nav.has-plate a[aria-current] { text-decoration-color: transparent; }
@media (hover: hover) {
  .mwm-sprint-nav a:hover { color: var(--field-blue); }
}
@media (forced-colors: active) {
  .mwm-nav-plate { display: none; }
  .mwm-sprint-nav.has-plate a[aria-current] { text-decoration-color: currentColor; }
}
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-sprint-nav.is-sliding .mwm-nav-plate {
    transition: transform 260ms var(--ease-out);
  }
}

@media (max-width: 640px) and (pointer: coarse), (max-height: 520px) and (pointer: coarse) {
  .mwm-sprint-nav-box { container: mwm-nav / inline-size; }

  .mwm-sprint-nav a {
    justify-content: center;
    min-width: max(44px, 2.75rem);
  }

  /* When the available width is small relative to the text, keep links in view by wrapping. */
  @container mwm-nav (min-width: 17rem) {
    .mwm-sprint-nav {
      flex-wrap: nowrap;
      overflow-x: auto;
      padding-inline: 0.75rem;
      scroll-padding-inline: 0.75rem;
      scroll-snap-type: x proximity;
      scrollbar-width: none;
      mask-image: linear-gradient(to right, transparent, #000 0.5rem, #000 calc(100% - 0.5rem), transparent);
    }

    .mwm-sprint-nav a {
      flex: none;
      padding-inline: 0.25rem;
      white-space: nowrap;
      scroll-snap-align: start;
    }

    .mwm-sprint-nav a:focus-visible { outline-offset: -0.125rem; }
  }
}

.mwm-sheet .sheet-title { padding-block: clamp(2rem, 5vw, 4.5rem); }
.mwm-sheet .sheet-title .wrap { display: grid; gap: 0.75rem; }
.mwm-sheet .sheet-body { padding-block: clamp(2rem, 5vw, 4rem); }
.mwm-sheet .sheet-body .wrap { display: grid; gap: clamp(1.5rem, 3vw, 3rem); }
.mwm-sheet .hbox { container-type: inline-size; }
.mwm-sheet .hbox > .display { font-size: min(var(--pn-d1), 9cqi); overflow-wrap: anywhere; }
.mwm-sheet .hbox > .display-2 { font-size: min(var(--pn-d2), 9cqi); overflow-wrap: anywhere; }
.mwm-sheet .sheet-columns {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
  align-items: start; gap: clamp(1.5rem, 4vw, 4rem);
}
.mwm-sheet .sheet-ruled { display: grid; gap: 0.75rem; border-top: 0.125rem solid currentColor; padding-top: 1rem; }
.mwm-sheet .sheet-ruled ul { padding-inline-start: 1.25rem; }
.mwm-sheet .sheet-ruled li + li { margin-top: 0.35rem; }
.mwm-sheet .sheet-ruled .key { justify-self: start; }
.mwm-sheet .sheet-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
</style>
