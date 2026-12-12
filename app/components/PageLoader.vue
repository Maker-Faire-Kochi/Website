<script setup lang="ts">
/*
 * First-load curtain: Makey taps a nail home while a label-maker prints the page name
 * and a ruler fills, then the whole yellow panel DROPS off the screen (Makey hops off it).
 *
 * Timeline (all CSS; JS only moves the exit earlier):
 *   0 ms      first paint: hammer taps every 520 ms (hits at ~355, 875, 1395 ms),
 *             tape feeds out 150-1050 ms, ruler fills in uneven steps to 1045 ms
 *   >= 560 ms JS path: hero poster decoded -> `.is-ready` -> drop starts now
 *   1200 ms   CSS deadline: the drop starts anyway (no JS, stalled poster or hydration)
 *   +680 ms   drop ends; the layer goes `visibility: hidden` (so gone by 1880 ms at worst)
 * The home headline rises at 1050 ms (`Hero.vue`, SplitText delay) under the falling panel.
 */
/*
 * Only on a fresh document (server render + hydration): the curtain is there from the first paint, so
 * the order is always "loading, then the page". On a client-side navigation to the homepage the page is
 * already on screen, and a curtain mounting then would play OVER it (page, loader, page again), so it is
 * not rendered; the route bar in app.vue covers that case.
 */
const firstDocumentRender = import.meta.server || useNuxtApp().isHydrating
/* Gone for good once it has dropped. The CSS deadline hides it by 1880 ms after first paint, and mount
 * is after first paint, so 2200 ms after mount is always later. Leaving a finished curtain in the DOM let
 * a stylesheet swap on a later navigation restart its animations and put it back over the page. */
const gone = ref(false)

const props = withDefaults(defineProps<{
  label?: string
  posterSelector?: string
}>(), {
  label: 'Maker Faire Kochi',
  posterSelector: '.hero-stage .scene-poster img, .hero-art .scene-poster img',
})

/* Must stay below the CSS deadline (1200 ms): a later JS drop would restart a drop in flight. */
const DEADLINE_GUARD_MS = 1150
const ready = ref(false)
const panel = ref<HTMLElement>()
let disposed = false
let opening: ReturnType<typeof setTimeout> | undefined
let removal: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  removal = setTimeout(() => { gone.value = true }, 2200)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const poster = document.querySelector<HTMLImageElement>(props.posterSelector)
  const earliestExit = performance.now() + 560

  function reveal() {
    if (disposed) return
    opening = setTimeout(() => {
      // The drop clock is the panel's own CSS animation (it starts at first paint, not at mount).
      const clock = panel.value?.getAnimations?.()[0]?.currentTime
      if (typeof clock !== 'number' || clock < DEADLINE_GUARD_MS) ready.value = true
    }, Math.max(0, earliestExit - performance.now()))
  }

  if (poster) void poster.decode().then(reveal, reveal)
  else reveal()
})

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(opening)
  clearTimeout(removal)
})
</script>

<template>
  <div v-if="firstDocumentRender && !gone" class="loader-deadline" :class="{ 'is-ready': ready }" aria-hidden="true">
    <div ref="panel" class="loader">
      <div class="loader-card">
        <svg class="loader-makey" viewBox="24 0 252 216" focusable="false">
          <ellipse cx="128" cy="200" rx="78" ry="7" fill="#222" opacity=".14" />
          <ellipse cx="234" cy="200" rx="32" ry="5" fill="#222" opacity=".14" />
          <g stroke="#262224" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
            <!-- workbench block and the nail being driven in -->
            <rect x="208" y="177" width="52" height="20" rx="3" fill="#E7A95B" />
            <path d="M216 186h12m10 4h14" fill="none" stroke-width="2.5" opacity=".55" />
            <g class="loader-nail">
              <path d="M232 163v13" fill="none" stroke-width="4" />
              <rect x="225" y="160" width="14" height="4" rx="1.5" fill="#A3ADB7" />
            </g>

            <g class="loader-body">
            <g fill="#A3ADB7">
              <rect x="82" y="151" width="24" height="38" rx="10" />
              <rect x="132" y="151" width="24" height="38" rx="10" />
            </g>
            <g fill="#ED1C24">
              <path d="M82 179h19q9 0 9 10v7H68v-5q0-12 14-12Z" />
              <path d="M138 179h19q14 0 14 12v5h-42v-7q0-10 9-10Z" />
            </g>

            <!-- hammer arm, drawn in the strike pose and swung about the shoulder -->
            <g class="loader-hammer">
              <path d="M163 124 198 145" fill="none" stroke-width="23" />
              <path d="M163 124 198 145" fill="none" stroke="#A3ADB7" stroke-width="16" />
              <rect x="196" y="142" width="38" height="7" rx="3.5" fill="#C98A4B" />
              <rect x="224" y="128" width="16" height="31" rx="3" fill="#5E6872" />
              <circle cx="200" cy="146" r="10" fill="#FFF9E9" />
            </g>
            <g class="loader-spark" fill="none" stroke="#C4121A" stroke-width="3">
              <path d="M214 160l-7-4m5 11-8 1m34-10 7-6m-2 15 8 1" />
            </g>

            <path d="M78 119l-20 8-9 32 16 5 11-27 9-4Z" fill="#A3ADB7" />
            <path d="M49 155q-11 2-11 13 0 10 10 11l13-3q8-2 8-9l-1-8Z" fill="#FFF9E9" />
            <g fill="#ED1C24">
              <circle cx="77" cy="124" r="13" />
              <circle cx="163" cy="124" r="13" />
              <rect x="78" y="100" width="85" height="69" rx="21" />
            </g>
            <circle cx="120" cy="138" r="19" fill="#FFF9E9" />
            <path d="M109 147v-19h5l6 7 6-7h5v19h-5v-11l-6 7-6-7v11Z" fill="#C71620" stroke="none" />
            <path d="M87 53l-7-21m71 21 7-25" fill="none" />
            <g fill="#ED1C24">
              <circle cx="78" cy="27" r="6" />
              <circle cx="160" cy="23" r="6" />
              <path d="M68 79a52 43 0 0 1 104 0v8q0 24-27 24H95q-27 0-27-24Z" />
            </g>
            <path d="M81 58q10-12 28-15" fill="none" stroke="#FF9A8A" />
            <rect x="76" y="66" width="88" height="37" rx="18.5" fill="#262224" />
            <!-- eyes on the work: shifted toward the nail -->
            <g class="loader-eyes" fill="#FFDD61" stroke="none">
              <circle cx="104" cy="86.5" r="9" />
              <circle cx="144" cy="86.5" r="9" />
            </g>
            </g>
          </g>
        </svg>

        <div class="loader-label">
          <span class="loader-slot"><span class="loader-tape">{{ label }}</span></span>
          <span class="loader-printer"><span class="loader-printer-screen" /></span>
        </div>

        <div class="loader-meter">
          <span class="loader-ruler"><span class="loader-fill" /></span>
          <svg class="loader-gears" viewBox="0 0 48 28" focusable="false">
            <g class="loader-gear loader-gear-a">
              <circle cx="13" cy="14" r="9.5" fill="none" stroke="#222" stroke-width="5" stroke-dasharray="3.73 3.73" />
              <circle cx="13" cy="14" r="8" fill="#222" />
              <circle cx="13" cy="14" r="2.6" fill="#FFE86C" />
            </g>
            <g class="loader-gear loader-gear-b">
              <circle cx="33.5" cy="14" r="7" fill="none" stroke="#2B19D9" stroke-width="5" stroke-dasharray="3.66 3.66" />
              <circle cx="33.5" cy="14" r="5.6" fill="#2B19D9" />
              <circle cx="33.5" cy="14" r="2" fill="#FFE86C" />
            </g>
          </svg>
        </div>
        <p class="loader-status">
          <span class="loader-light" />
          {{ ready ? 'Ready' : 'Loading' }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ---- layer + deadline ------------------------------------------------------------- */
.loader-deadline {
  --drop: 680ms;
  --deadline: 1200ms;
  position: fixed;
  inset: 0;
  z-index: 300;
  overflow: hidden; /* the tilted, falling panel never widens the page */
  pointer-events: none;
  /* Starts at first paint, including with JavaScript disabled. */
  /* Longhands: the production minifier reordered the shorthand (calc() first = duration, 1ms = delay),
     so the curtain hid at once and .is-ready brought it back over the page. */
  animation-name: loader-gone;
  animation-duration: 1ms;
  animation-timing-function: linear;
  animation-delay: calc(var(--deadline) + var(--drop));
  animation-fill-mode: forwards;
}

.loader {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding:
    max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
    max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
  color: var(--pn-ink);
  background: var(--field-yellow);
  transform-origin: 50% 0;
  will-change: transform;
  animation: loader-drop var(--drop) linear var(--deadline) both;
}

/* the panel's ink top edge: off-screen while loading, it shows the panel falling over a same-colour hero */
.loader::before {
  content: '';
  position: absolute;
  inset: auto -10% 100%;
  height: 0.5rem;
  background: var(--pn-ink);
}

/* JS exit: new animation names restart the same motion now (a delay change alone would not). */
.loader-deadline.is-ready {
  animation-name: loader-gone-now;
  animation-duration: 1ms;
  animation-timing-function: linear;
  animation-delay: var(--drop);
  animation-fill-mode: forwards;
}
.is-ready .loader { animation: loader-drop-now var(--drop) linear both; }
.is-ready .loader-body { animation: makey-hop-now var(--drop) linear both; }
.is-ready .loader-fill { animation: none; transform: scaleX(1); }

/* ---- card ------------------------------------------------------------------------- */
.loader-card {
  display: grid;
  justify-items: center;
  width: min(28rem, 100%);
  text-align: center;
}

.loader-makey {
  width: min(21rem, 74vw, 46svh);
  height: auto;
  overflow: visible;
}

/* Makey alone hops; the bench, nail and shadows stay on the falling panel */
.loader-body {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: makey-hop var(--drop) linear var(--deadline) both;
}

.loader-hammer {
  transform-origin: 163px 124px;
  animation: loader-tap 520ms ease-in infinite;
}

.loader-spark {
  transform-origin: 232px 162px;
  animation: loader-spark 520ms linear infinite;
}

.loader-nail { animation: loader-sink 1560ms linear both; }

.loader-eyes {
  transform-origin: center;
  transform-box: fill-box;
  animation: loader-blink 140ms ease 620ms both;
}

/* label-maker: the tape feeds out LEFTWARD from the ink body on its right, first letter first */
.loader-label {
  display: flex;
  align-items: center;
  max-width: 100%;
  margin-top: 0.4rem;
}

.loader-printer {
  flex: none;
  display: grid;
  place-items: center;
  width: 2.6em;
  height: 2.4em;
  border-radius: 0.5em;
  background: var(--pn-ink);
  font-size: clamp(0.9rem, 4vw, 1.6rem);
  position: relative;
  z-index: 1;
}

.loader-printer-screen {
  width: 1.4em;
  height: 0.6em;
  border-radius: 0.15em;
  background: #FFE86C;
  opacity: 0.85;
}

.loader-slot {
  min-width: 0;
  overflow: hidden;
  padding-block: 0.25rem;
}

.loader-tape {
  display: block;
  padding: 0.45em 0.7em 0.4em 1.1em;
  font: 400 clamp(0.9rem, 4vw, 1.6rem)/1.1 var(--font-panel);
  text-transform: uppercase;
  white-space: nowrap;
  color: #fff;
  background: var(--field-blue);
  /* cut end of the tape */
  clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 0.35em 75%, 0 50%, 0.35em 25%);
  animation: loader-feed 900ms steps(12, jump-start) 150ms both;
}

/* ruler + gear train */
.loader-meter {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: min(19rem, 100%);
  margin-top: 0.9rem;
}

.loader-ruler {
  position: relative;
  flex: 1;
  height: 0.9rem;
  overflow: hidden;
  border: 2px solid var(--pn-ink);
  border-radius: 0.2rem;
  background:
    repeating-linear-gradient(90deg, var(--pn-ink) 0 2px, transparent 2px 12.5%) 0 0 / 100% 45% no-repeat,
    #FFF9E9;
}

.loader-fill {
  position: absolute;
  inset: 45% 0 0;
  background: var(--color-red-cta);
  transform-origin: 0 50%;
  transform: scaleX(0);
  animation: loader-fill 1100ms step-end both;
}

.loader-gears {
  flex: none;
  width: 2.6rem;
  height: auto;
  overflow: visible;
}

.loader-gear { transform-box: fill-box; transform-origin: center; }
.loader-gear-a { animation: loader-turn 1.6s linear infinite; }
.loader-gear-b { animation: loader-turn 1.2s linear infinite reverse; }

.loader-status {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.6rem 0 0;
  font: 600 0.75rem/1 var(--font-readout);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.loader-light {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--color-red-cta);
  animation: loader-pulse 520ms steps(2, jump-none) infinite;
}

/* ---- loading motion --------------------------------------------------------------- */
/* raise, wind up, strike (hit lands at 68% = ~355 ms), small rebound */
@keyframes loader-tap {
  0% { transform: rotate(-30deg); }
  50% { transform: rotate(-36deg); animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6); }
  68% { transform: rotate(0deg); animation-timing-function: ease-out; }
  76% { transform: rotate(-5deg); animation-timing-function: ease-in-out; }
  100% { transform: rotate(-30deg); }
}

@keyframes loader-spark {
  0%, 66% { opacity: 0; transform: scale(0.4); }
  70% { opacity: 1; transform: scale(1); }
  84%, 100% { opacity: 0; transform: scale(1.3); }
}

/* the nail goes down one notch per hit (~355, 875, 1395 ms) */
@keyframes loader-sink {
  0%, 22% { transform: translateY(0); }
  23%, 55% { transform: translateY(2px); }
  56%, 88% { transform: translateY(4px); }
  89%, 100% { transform: translateY(6px); }
}

@keyframes loader-feed {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

/* uneven steps: fast at first, last notch near the deadline */
@keyframes loader-fill {
  0% { transform: scaleX(0); }
  8% { transform: scaleX(0.25); }
  20% { transform: scaleX(0.5); }
  32% { transform: scaleX(0.625); }
  45% { transform: scaleX(0.75); }
  70% { transform: scaleX(0.875); }
  95%, 100% { transform: scaleX(1); }
}

@keyframes loader-turn { to { transform: rotate(360deg); } }
@keyframes loader-pulse { 50% { opacity: 0.25; } }
@keyframes loader-blink { 50% { transform: scaleY(0.12); } }

/* ---- exit: a short lift, then the panel falls with gravity and tips ---------------- */
@keyframes loader-drop {
  0% { transform: none; animation-timing-function: cubic-bezier(0.3, 0, 0.5, 1); }
  14% { transform: translateY(-2%) rotate(-0.8deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.4); }
  100% { transform: translateY(125%) rotate(6deg); }
}
@keyframes loader-drop-now {
  0% { transform: none; animation-timing-function: cubic-bezier(0.3, 0, 0.5, 1); }
  14% { transform: translateY(-2%) rotate(-0.8deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.4); }
  100% { transform: translateY(125%) rotate(6deg); }
}

/* Makey crouches and hops up as the floor goes, then falls behind it */
@keyframes makey-hop {
  0% { transform: none; animation-timing-function: ease-out; }
  12% { transform: translateY(3%) scale(1.06, 0.9); animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1); }
  45% { transform: translateY(-55%) rotate(-8deg); animation-timing-function: cubic-bezier(0.5, 0, 1, 0.5); }
  100% { transform: translateY(-10%) rotate(-22deg); }
}
@keyframes makey-hop-now {
  0% { transform: none; animation-timing-function: ease-out; }
  12% { transform: translateY(3%) scale(1.06, 0.9); animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1); }
  45% { transform: translateY(-55%) rotate(-8deg); animation-timing-function: cubic-bezier(0.5, 0, 1, 0.5); }
  100% { transform: translateY(-10%) rotate(-22deg); }
}

/* hidden at BOTH ends + fill forwards only: a 1 ms run can end at progress 0.99999...,
   where a visible -> hidden interpolation is still visible */
@keyframes loader-gone { from, to { visibility: hidden; } }
@keyframes loader-gone-now { from, to { visibility: hidden; } }

/* The whole selector inside :global(): a scoped `:global(html…) .x` keeps only the html part and
   would hide the entire page under Pause. */
:global(html[data-motion='paused'] .loader-deadline) {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .loader-deadline { display: none; }
}
</style>
