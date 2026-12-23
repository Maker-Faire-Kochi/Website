<script setup lang="ts">
import { EVENT } from '~~/shared/faire'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Pause, Play, Volume2, VolumeX } from '@lucide/vue'
import { usePanelSound } from '~/composables/usePanelSound'

/**
 * Pinned title strip — the site's only navigation. It docks along the bottom
 * of the viewport on the page's own grid and names the sheet being read.
 *
 * Replaces the old sticky bordered top bar *and* its hamburger drawer. A bottom
 * bar is the correct primary-nav pattern on phones, so one component now serves
 * every breakpoint and the drawer is gone entirely.
 *
 * Ordering note: this component is mounted FIRST in app.vue, before <main>.
 * Visual bottom placement is CSS-only. A permanently visible primary nav that a
 * keyboard user can only reach after tabbing the whole page is a real failure,
 * and it outweighs the mild visual/DOM order mismatch.
 *
 * `links` is the seam: adding the remaining sections later is a push here, not
 * a markup edit.
 *
 * KEYBOARD AVOIDANCE WAS REMOVED, and it must come back with any future form.
 * This rail used to hide itself on phones whenever an <input> was focused and
 * `visualViewport` shrank, because the on-screen keyboard pins a fixed bottom
 * rail directly over the field being typed in. The only field on the site was
 * the footer newsletter, which is gone, so the code was unreachable.
 *
 * If you add ANY input, textarea or contenteditable to this page, restore it --
 * and key it off `visualViewport`, NOT focusin/focusout. Focus tracking looks
 * simpler and is broken: removing a focused element (a v-if on submit, say)
 * does not reliably fire focusout, so the rail stays hidden forever, taking the
 * site's only navigation with it. visualViewport measures the keyboard itself
 * and self-heals. Guard it with an activeElement check so a pinch zoom, which
 * also shrinks the visual viewport, does not hide the nav.
 */
/**
 * Order MUST match the page order. This is not cosmetic: recompute() below
 * walks this array and keeps OVERWRITING `current`, so the last link whose
 * section has crossed the 40% line wins. With the old order (countdown first)
 * the countdown moving to the bottom of the page would leave "Domains"
 * highlighted while the reader was actually in the countdown.
 */
const links = [
  { id: 'top', href: '#top', label: 'The event', n: '00' },
  { id: 'about', href: '#about', label: 'What is Maker Faire?', n: '01' },
  { id: 'kochi', href: '#kochi', label: 'Why Kochi, why now', n: '02' },
  { id: 'categories', href: '#categories', label: 'Where are the makers?', n: '03' },
  { id: 'workshop', href: '#workshop', label: 'Woodwork & joinery', n: '04' },
  { id: 'bench', href: '#bench', label: 'Electronics & IoT', n: '05' },
  { id: 'noise', href: '#noise', label: 'Make some noise', n: '06' },
  { id: 'take-part', href: '#take-part', label: 'Three ways in', n: '07' },
  { id: 'makewithmakey', href: '#makewithmakey', label: 'Make with Makey', n: '08' },
  { id: 'countdown', href: '#countdown', label: 'When', n: '09' },
  { id: 'beyond', href: '#beyond', label: '2027 and beyond', n: '10' },
]

const activeId = ref<string>('top')
const activeIndex = computed(() => Math.max(0, links.findIndex(l => l.id === activeId.value)))
const current = computed(() => links[activeIndex.value]!)
const lastN = links[links.length - 1]!.n
/** How far along the route the reader is, 0..1, for the progress line. */
const progress = computed(() => activeIndex.value / (links.length - 1))

/**
 * The stations used to be ten numbered balloons in the rail itself. They are
 * now one counter (current / last, the section's name, a progress line) so the
 * rail has room for the Badge key at every width; the counter opens the list
 * of sections as a native popover (light dismiss and Esc come with it).
 */
const sections = ref<HTMLElement | null>(null)
function closeSections() {
  sections.value?.hidePopover?.()
}

const { enabled: soundOn, toggle: toggleSound } = usePanelSound()

/**
 * The page's one motion switch (WCAG 2.2.2): stops the 3D stage and every
 * other decorative animation, and is remembered. Hidden only when the OS has
 * already turned motion off, because then there is nothing for it to stop.
 */
const { view: motion, toggle: toggleMotion } = useMotion()
const paused = computed(() => motion.value === 'paused')

/**
 * Active-section tracking.
 *
 * Deliberately NOT an IntersectionObserver. The obvious rootMargin trick for a
 * "line at 40% of the viewport" — '-40% 0px -60% 0px' — is broken: per spec,
 * rootMargin percentages resolve against the root's WIDTH, not its height. On a
 * 1920x1080 viewport that is -768px/-1152px applied to a 1080px-tall root, i.e.
 * a negative-height rectangle that never fires. Making IO correct would mean
 * pixel margins recomputed from innerHeight plus tearing down and rebuilding the
 * observer on every resize.
 *
 * A rAF-throttled passive scroll listener reading fresh rects is fewer lines and
 * handles resize for free.
 */
function recompute() {
  const line = window.innerHeight * 0.4
  let current = 'top'
  for (const l of links) {
    const el = document.getElementById(l.id)
    if (el && el.getBoundingClientRect().top <= line) current = l.id
  }
  activeId.value = current
}

let ticking = false
function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    recompute()
    ticking = false
  })
}

onMounted(() => {
  recompute()
  window.addEventListener('scroll', onScroll, { passive: true })
  // Reuses the rAF throttle: innerHeight feeds recompute(), so orientation
  // changes, resizes and zoom would otherwise strand aria-current on the wrong
  // section until the next scroll.
  window.addEventListener('resize', onScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
})
</script>

<template>
  <div class="rail-wrap">
    <nav id="primary-nav" class="rail" aria-label="Primary">
      <button
        type="button"
        class="rail-where"
        popovertarget="rail-sections"
        data-key-sound
      >
        <span class="visually-hidden">Section </span>
        <span class="rail-mobile-label" aria-hidden="true">Sections</span>
        <span class="rail-count"><span class="rail-cur">{{ current.n }}</span> / {{ lastN }}</span>
        <span class="rail-title">{{ current.label }}</span>
        <span class="rail-bar" aria-hidden="true">
          <span class="rail-bar-fill" :style="{ transform: `scaleX(${progress})` }" />
        </span>
      </button>

      <!-- The route: the same stations as the page, in the same order. -->
      <ol id="rail-sections" ref="sections" class="rail-sections" popover aria-label="Sections">
        <li
          v-for="(l, i) in links"
          :key="l.id"
          :class="{ 'is-past': i < activeIndex, 'is-lit': i === activeIndex }"
        >
          <a
            :href="l.href"
            class="rail-stn"
            data-key-sound
            :aria-current="i === activeIndex ? 'location' : undefined"
            @click="closeSections"
          >
            <span class="rail-n" aria-hidden="true">{{ l.n }}</span>
            <span>{{ l.label }}</span>
          </a>
        </li>
      </ol>

      <!-- The sprint's own site: always one tap away from the main page's rail. -->
      <a href="/makewithmakey" class="key rail-key rail-key-mwm" aria-label="Make with Makey: the online build sprint">
        <span class="rail-key-dot" aria-hidden="true" /><span class="rail-wide">Make with&nbsp;</span>Makey
      </a>

      <a href="/media-pack" class="key rail-key"><span class="rail-wide">Make your&nbsp;</span>badge</a>

      <a :href="EVENT.registerUrl" class="key key-red rail-key">Register</a>

      <button
        v-if="motion !== 'reduced'"
        type="button"
        class="rail-icon"
        data-key-sound
        :aria-pressed="paused"
        aria-label="Pause motion"
        :title="paused ? 'Play motion' : 'Pause motion'"
        @click="toggleMotion"
      >
        <Play v-if="paused" :size="16" :stroke-width="1.75" aria-hidden="true" />
        <Pause v-else :size="16" :stroke-width="1.75" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="rail-icon"
        data-key-sound
        role="switch"
        :aria-checked="soundOn"
        aria-label="Sound"
        :title="soundOn ? 'Sound on' : 'Sound off'"
        @click="toggleSound"
      >
        <Volume2 v-if="soundOn" :size="16" :stroke-width="1.75" aria-hidden="true" />
        <VolumeX v-else :size="16" :stroke-width="1.75" aria-hidden="true" />
        <!-- Visible state where the strip has room; the switch's name stays "Sound". -->
        <span class="rail-icon-text" aria-hidden="true">{{ soundOn ? 'Sound on' : 'Sound off' }}</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
/* A small floating strip in the drawing's own language: paper, one ink
   hairline, a soft drop. It replaced a full-width 58px bar. */
.rail-wrap {
  position: fixed;
  left: 50%;
  bottom: calc(12px + env(safe-area-inset-bottom));
  z-index: 120;
  transform: translateX(-50%);
  max-width: calc(100vw - 16px);
}

/* Big screens: the rail is px-built, so it steps up with the page's rem
   scale (main.css); --rail-h steps with it there. */
@media (min-width: 2400px) {
  .rail-wrap { zoom: 1.25; }
}

@media (min-width: 2880px) {
  .rail-wrap { zoom: 1.5; }
}

@media (min-width: 3600px) {
  .rail-wrap { zoom: 2; }
}

.rail {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 44px;
  padding: 0 0.375rem 0 0.75rem;
  background-color: var(--pn-enamel);
  border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.12);
}

/* ── Where you are: counter, section name, progress line ── */
.rail-where {
  display: grid;
  grid-template-columns: auto auto;
  grid-template-rows: auto 3px;
  align-content: center;
  column-gap: 0.6rem;
  row-gap: 5px;
  height: 36px;
  padding: 0 0.5rem;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pn-ink);
  font: 600 11px/1 var(--font-readout);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
}

.rail-where:hover {
  border-color: var(--pn-ink);
}

.rail-where:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.rail-count {
  color: var(--pn-label);
  font-variant-numeric: tabular-nums;
}

.rail-mobile-label { display: none; }

.rail-cur {
  color: var(--field-blue);
  font-weight: 700;
}

/* A fixed width, so the strip does not shift as the name changes. */
.rail-title {
  width: 168px;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}

.rail-bar {
  grid-column: 1 / -1;
  height: 3px;
  background: rgba(43, 25, 217, 0.16);
  overflow: hidden;
}

.rail-bar-fill {
  display: block;
  height: 100%;
  background: var(--field-blue);
  transform-origin: 0 50%;
  transition: transform 320ms var(--ease-out);
}

/* ── The list of sections (a popover above the strip) ── */
.rail-sections {
  position: fixed;
  inset: auto auto calc(64px + env(safe-area-inset-bottom)) 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100vw - 16px);
  max-height: calc(100svh - 80px);
  margin: 0;
  padding: 0.375rem;
  overflow-y: auto;
  list-style: none;
  background: var(--pn-enamel);
  color: var(--pn-ink);
  border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.12);
}

.rail-stn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 40px;
  padding: 0 0.75rem 0 0.375rem;
  color: var(--pn-ink);
  font: 500 12px/1.3 var(--font-readout);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-decoration: none;
}

.rail-stn:hover {
  background: rgba(34, 34, 34, 0.06);
}

.rail-stn:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}

.rail-n {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1.5px solid var(--field-blue);
  border-radius: 50%;
  background: var(--pn-enamel);
  color: var(--field-blue);
  font: 700 9.5px/1 var(--font-readout);
  letter-spacing: 0;
}

.is-past .rail-n {
  background: var(--field-blue);
  color: var(--pn-enamel);
}

.is-lit .rail-n {
  background: var(--field-yellow);
  box-shadow: 0 0 0 2px var(--field-blue);
}

/* ── Keys ── */
.rail-key {
  gap: 0;
  min-height: 32px;
  padding: 0.45rem 0.85rem 0.35rem;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.rail-key:not(.key-red) {
  border-width: 1.5px;
  color: var(--pn-ink);
}

/* Make with Makey: campaign yellow, a live red dot, so the sprint stands apart from the page keys. */
.rail-key-mwm {
  gap: 0.4em;
  background: var(--field-yellow);
}
.rail-key-mwm:not(.key-red) { color: var(--field-blue); border-color: var(--field-blue); }
.rail-key-dot {
  flex: none;
  width: 0.5em;
  height: 0.5em;
  border-radius: 50%;
  background: var(--color-red-cta);
}
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .rail-key-dot { animation: rail-dot-pulse 2.4s ease-in-out infinite; }
}
@keyframes rail-dot-pulse {
  50% { opacity: 0.35; transform: scale(0.7); }
}

.rail-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pn-ink);
  cursor: pointer;
}

.rail-icon:hover {
  border-color: var(--pn-ink);
}

.rail-icon[aria-pressed='true'],
.rail-icon[aria-checked='false'] {
  color: var(--pn-label);
}

/* The sound switch spells its state out, beside its icon, where the strip has room. */
.rail-icon[role='switch'] {
  display: inline-flex;
  gap: 0.4rem;
  width: auto;
  min-width: 32px;
  padding: 0 0.45rem;
}

.rail-icon-text {
  font: 600 11px/1 var(--font-readout);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .rail-icon-text {
    display: none;
  }

  .rail-icon[role='switch'] {
    width: 32px;
    padding: 0;
  }
}

/* Room is short: the counter drops the section's name, then "Make your". */
@media (max-width: 720px) {
  .rail-title {
    display: none;
  }
}

@media (max-width: 560px) {
  .rail-wide {
    display: none;
  }
}

/* A phone: the strip spans the screen and the counter takes the slack, so
   its progress line grows and both keys and both toggles are always whole. */
@media (max-width: 480px) {
  .rail-wrap {
    left: 8px;
    right: 8px;
    transform: none;
    max-width: none;
  }

  .rail {
    gap: 0.125rem;
    height: 46px;
    padding-inline: 0.25rem;
  }

  .rail-where {
    flex: 1 1 auto;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto 2px;
    row-gap: 3px;
    min-inline-size: 2.75rem;
    height: 44px;
    padding-inline: 0.1875rem;
    font-size: 0.625rem;
  }

  .rail-mobile-label {
    display: block;
    font-size: 0.5625rem;
    font-weight: 800;
  }

  .rail-key {
    min-inline-size: 44px;
    min-height: 44px;
    padding-inline: clamp(0.25rem, 1.3vw, 0.5rem);
    font-size: 0.6875rem;
    letter-spacing: 0.03em;
    text-align: center;
    white-space: normal;
  }

  .rail-icon,
  .rail-icon[role='switch'] {
    flex: 0 0 44px;
    justify-content: center;
    width: 44px;
    height: 44px;
  }

  .rail-stn { min-height: 44px; }

  /* "Makey" alone must fit the 44px key at 320 wide: no dot, no tracking. */
  .rail-key-mwm { letter-spacing: 0; }
  .rail-key-mwm .rail-key-dot { display: none; }

  .rail-sections {
    width: calc(100vw - 16px);
    max-height: calc(100svh - 80px - env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .rail-bar-fill {
    transition: none;
  }
}
</style>
