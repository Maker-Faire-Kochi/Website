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
        <!-- Makey after the official Maker Faire mark: red shapes, white gaps, round white eyes, never antennae.
             Each part is laid down three times: ink edge, white edge, then the red on top. -->
        <svg class="loader-makey" viewBox="24 6 274 204" focusable="false">
          <defs>
            <g id="loader-makey-body">
              <path d="M82 57a38 37 0 0 1 76 0Z" />
              <rect x="73.5" y="61" width="93" height="67.5" rx="13" />
              <path d="M70 72v43H35V97q0-25 25-25Z" />
              <path d="M170 72v43h35V97q0-25-25-25Z" />
              <path d="M43 118.5h24l3 31H37Z" />
              <path d="M37 153h33v8q0 12-13 12h-5q-15 0-15-12Z" />
              <path d="M83 132h26v18.5H83ZM131 132h26v18.5h-26Z" />
              <path d="M80 154h30.5l1 27H76.5ZM129.5 154H160l3.5 27h-35Z" />
              <path d="M75 184.5h36.5V196H64v-3.5ZM128.5 184.5H165l11 8v3.5h-47.5Z" />
            </g>
            <g id="loader-makey-arm">
              <path d="M174 116h20l5 31h-30Z" />
              <path d="M168.5 150.5h31v8q0 11-11 11h-9q-11 0-11-11Z" />
            </g>
          </defs>
          <ellipse cx="120" cy="199" rx="82" ry="6.5" fill="#222" opacity=".14" />
          <ellipse cx="257" cy="199" rx="33" ry="5" fill="#222" opacity=".14" />
          <g stroke="#262224" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
            <!-- workbench block and the nail being driven in -->
            <rect x="231" y="177" width="52" height="20" rx="3" fill="#E7A95B" />
            <path d="M239 186h12m10 4h14" fill="none" stroke-width="2.5" opacity=".55" />
            <g class="loader-nail">
              <path d="M255 163v13" fill="none" stroke-width="4" />
              <rect x="248" y="160" width="14" height="4" rx="1.5" fill="#A3ADB7" />
            </g>

            <g class="loader-body">
              <!-- hammer arm, drawn in the strike pose and swung about the elbow -->
              <g class="loader-hammer">
                <rect x="212" y="142.5" width="40" height="7" rx="3.5" fill="#C98A4B" />
                <rect x="247" y="129" width="16" height="31" rx="3" fill="#5E6872" />
                <g transform="rotate(-43 184 113)">
                  <use href="#loader-makey-arm" stroke-width="12" />
                  <use href="#loader-makey-arm" stroke="#FFF9E9" stroke-width="6" />
                  <use href="#loader-makey-arm" fill="#ED1C24" stroke="none" />
                </g>
              </g>
              <g class="loader-spark" fill="none" stroke="#C4121A" stroke-width="3">
                <path d="M237 160l-7-4m5 11-8 1m34-10 7-6m-2 15 8 1" />
              </g>

              <use href="#loader-makey-body" stroke-width="12" />
              <use href="#loader-makey-body" stroke="#FFF9E9" stroke-width="6" />
              <g stroke="none">
                <use href="#loader-makey-body" fill="#ED1C24" />
                <path d="M73 93.2h94v2.6H73Z" fill="#FFF9E9" />
                <circle cx="120" cy="94.5" r="25" fill="#FFF9E9" />
                <path d="M103.5 111V78h10.5l6 19.5 6-19.5h10.5v33h-7.5V91l-6 20h-6l-6-20v20Z" fill="#ED1C24" />
                <!-- eyes on the work: shifted toward the nail -->
                <g class="loader-eyes" fill="#FFF9E9">
                  <circle cx="101" cy="43.5" r="8.5" />
                  <circle cx="142" cy="43.5" r="8.5" />
                </g>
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
  transform-origin: 184px 113px;
  animation: loader-tap 520ms ease-in infinite;
}

.loader-spark {
  transform-origin: 255px 162px;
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
