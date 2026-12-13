<script setup lang="ts">
import { stampDate } from '~~/shared/mwm/stampDate'
import { TOP_PRIZE, WEEKS } from '~~/shared/mwm/schedule'
import { PASSPORT_LINK, REGISTER_LINK, useMwmAccount } from '../composables/useMwmAccount'
import MwmMakey from './MwmMakey.vue'
import StampTool from './passport/StampTool.vue'
import InkPad from './passport/InkPad.vue'
import { IMPACT_MS, PUNCH_GAP, aimAtPad, thunkAt } from './passport/punch'
import './passport-stamp.css'

const { account } = useMwmAccount()
const { view, mounted } = useMotion()
const book = ref<HTMLElement | null>(null)
const pad = ref<{ $el: Element } | null>(null)

/** Point each stamp's tool at its colour on the ink pad (layout space, so the tilted closed book is fine). */
function aim() {
  const el = book.value
  if (!el) return
  aimAtPad(pad.value?.$el ?? null, [...el.querySelectorAll<HTMLElement>('.pp-punch-spot')]
    .map(origin => ({ origin, ink: origin.dataset.ink === 'red' ? 'red' as const : 'blue' as const })))
}

/**
 * The WebGL booklet (`mwm-passport`) when it is playing; the HTML book below stays as the fallback
 * for reduced motion, Save-Data, no WebGL and before the first frame.
 */
const live = ref(false)
const book3d = ref<{ action(name: string): string | null } | null>(null)
/**
 * In a column of 40rem or less (the CSS container query) the book's cell is portrait, and the 3D book
 * is the notepad layout that opens top to bottom.
 */
const demo = ref<HTMLElement | null>(null)
const tall = ref(false)
let ro: ResizeObserver | null = null
onMounted(() => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  ro = new ResizeObserver(([e]) => { if (e) tall.value = e.contentRect.width <= 40 * rem })
  ro.observe(demo.value!)
})
onBeforeUnmount(() => ro?.disconnect())
const bookStatus = ref('')
/** Page by hand (the book also turns on a tap: left half back, right half on). Stops the autoplay. */
function page(name: 'prev' | 'next') {
  bookStatus.value = book3d.value?.action(name) ?? ''
}

/** Close the book and open it again: the CSS keys every step off the reveal state. */
function replay() {
  if (live.value) return void book3d.value?.action('replay')
  const el = book.value
  if (!el) return
  aim()
  el.dataset.revealState = 'pending'
  void el.offsetWidth
  el.dataset.revealState = 'entered'
  // The visitor pressed Replay: a thunk per punch, if the site's sound is on.
  thunkAt(Object.keys(STAMPS).map((_, i) => STAMP_START + i * STAMP_GAP + IMPACT_MS))
}

onMounted(() => {
  nextTick(aim)
  addEventListener('resize', aim, { passive: true })
})
onBeforeUnmount(() => removeEventListener('resize', aim))

// The week's opening day in IST, e.g. '14 DEC 26'. Same on server and client (fixed time zone).

interface SampleStamp {
  shape: 'rect' | 'circle' | 'oval'
  ink: 'blue' | 'red'
  rot: string
  specks: readonly [string, string, string][]
}

// The cover lands at 1100ms (see the timeline in the unscoped style block);
// stamps are then punched one after another (punch.ts, passport-stamp.css).
const STAMP_START = 1150
const STAMP_GAP = PUNCH_GAP

const STAMPS: Record<number, SampleStamp> = {
  0: { shape: 'rect', ink: 'blue', rot: '-7deg', specks: [['-4.6em', '-2.2em', '0.3em'], ['4.9em', '1.6em', '0.22em'], ['3.8em', '2.6em', '0.16em']] },
  1: { shape: 'circle', ink: 'red', rot: '11deg', specks: [['-4.9em', '1.4em', '0.26em'], ['4.4em', '-3.4em', '0.2em'], ['-3.6em', '-3.8em', '0.15em']] },
  2: { shape: 'oval', ink: 'red', rot: '-4deg', specks: [['6em', '-1.2em', '0.28em'], ['-5.8em', '2.4em', '0.2em'], ['5.2em', '2.6em', '0.15em']] },
}

const sampleWeeks = WEEKS.map((week, i) => {
  const status = i === 0 ? 'Submitted' as const : i <= 2 ? 'Accepted' as const : undefined
  const stamp = STAMPS[week.id]
  return {
    week: week.id,
    status,
    // A round stamp has room for short lines only: status on top, date below.
    top: stamp?.shape === 'circle' ? status : week.short,
    bottom: stamp?.shape === 'circle' ? stampDate(week.opens) : `${status} ${stampDate(week.opens)}`,
    stamp,
    style: stamp && { '--pp-rot': stamp.rot, '--pp-delay': `${STAMP_START + i * STAMP_GAP}ms` },
  }
})
</script>

<template>
  <section id="rewards" class="field field-yellow pp-section" aria-labelledby="rewards-title">
    <div class="wrap">
      <div id="passport" class="hbox mwm-anchor" data-reveal><h2 id="rewards-title" class="display-2">Your passport</h2></div>
      <div ref="demo" class="passport-demo">
        <p class="pp-cover-line">
          <span>Maker Passport <span aria-hidden="true">·</span> Make with Makey <span aria-hidden="true">·</span> Maker Faire Kochi</span>
          <span class="pp-sample-tag">Sample</span>
          <span v-if="mounted && view === 'running'" class="pp-keys">
            <template v-if="live">
              <button type="button" class="pp-replay" @click="page('prev')">Previous page</button>
              <button type="button" class="pp-replay" @click="page('next')">Next page</button>
            </template>
            <button type="button" class="pp-replay" @click="replay">Replay</button>
          </span>
          <span class="visually-hidden" role="status">{{ bookStatus }}</span>
        </p>
        <div class="passport-pair">
          <div class="pp-stack">
            <ThreeSceneSlot ref="book3d" :key="tall ? 'tall' : 'wide'" :scene="tall ? 'mwm-passport-tall' : 'mwm-passport'" class="pp-v2" data-focus="0.069 0.931 0.143 0.857" input-host=".pp-stack" aria-hidden="true" @playable="live = $event" @unavailable="live = false" />
            <div ref="book" class="pp-book" :class="{ 'visually-hidden': live }" role="group" aria-label="Sample maker passport" data-reveal="effect">
              <div class="pp-spread">
                <div class="pp-leaf pp-leaf-id">
                  <div class="pp-page pp-paper pp-id">
                    <p class="pp-page-head" aria-hidden="true"><span>Passport</span><span>Type P · MWM</span></p>
                    <div class="pp-id-body">
                      <div class="pp-photo" aria-hidden="true">
                        <svg viewBox="0 0 60 72" focusable="false">
                          <path d="M30 6v7" />
                          <circle cx="30" cy="5" r="2.6" />
                          <rect x="15" y="13" width="30" height="24" rx="6" />
                          <circle cx="24" cy="25" r="3.2" class="pp-eye" />
                          <circle cx="36" cy="25" r="3.2" class="pp-eye" />
                          <path d="M25 31.5h10" />
                          <path d="M26 37v5h8v-5" />
                          <path d="M8 72v-14c0-9 7-16 16-16h12c9 0 16 7 16 16v14" />
                        </svg>
                      </div>
                      <dl class="pp-fields">
                        <div class="pp-field pp-field-name">
                          <dt>Name</dt>
                          <dd class="pp-name">Your name</dd>
                        </div>
                        <div class="pp-field pp-field-wide">
                          <dt>Passport no.</dt>
                          <dd class="pp-no">MWM-27-00000</dd>
                        </div>
                        <div class="pp-field">
                          <dt>Issued</dt>
                          <dd>When you register</dd>
                        </div>
                        <div class="pp-field">
                          <dt>Valid</dt>
                          <dd>Dec 2026 to Feb 2027</dd>
                        </div>
                      </dl>
                    </div>
                    <p class="pp-mrz" aria-hidden="true">
                      <span>P&lt;MWM&lt;&lt;YOUR&lt;NAME&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</span>
                      <span>MWM2700000&lt;0IND2612147&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;04</span>
                    </p>
                  </div>
                  <span class="pp-turn-shade" aria-hidden="true" />
                </div>

                <div class="pp-leaf pp-leaf-visas">
                  <div class="pp-page pp-paper pp-visas">
                    <p class="pp-page-head" aria-hidden="true"><span>Visas</span><span>Weekly stamps</span></p>
                    <ol class="pp-slots" aria-label="Sample passport weeks" role="list">
                      <li v-for="w in sampleWeeks" :key="w.week" class="pp-slot" :class="{ 'is-empty': !w.status }">
                        <span class="label pp-slot-week"><span class="visually-hidden">Week </span><span aria-hidden="true">W</span>{{ w.week }}</span>
                        <span v-if="w.status" class="pp-slot-status">{{ w.status }}</span>
                        <span v-else class="visually-hidden">Not stamped yet</span>
                        <span v-if="w.stamp" class="pp-punch-spot" :data-ink="w.stamp.ink" :style="w.style" aria-hidden="true">
                          <span class="pp-stamp-wrap" :class="`pp-ink--${w.stamp.ink}`">
                            <span class="pp-lift" />
                            <span class="pp-ink" :class="[`pp-ink--${w.stamp.shape}`, `pp-ink--${w.stamp.ink}`]">
                              <span>{{ w.top }}</span>
                              <span class="pp-ink-mid">W{{ w.week }}</span>
                              <span>{{ w.bottom }}</span>
                            </span>
                            <span v-for="([dx, dy, s], k) in w.stamp.specks" :key="k" class="pp-speck" :style="{ '--pp-dx': dx, '--pp-dy': dy, '--pp-s': s }" />
                          </span>
                          <span class="pp-tool-shadow" />
                          <StampTool :class="`pp-ink--${w.stamp.ink}`" />
                        </span>
                      </li>
                    </ol>
                    <InkPad ref="pad" class="pp-sample-pad" />
                  </div>
                </div>

                <!-- The front cover. It only shows while the book opens; at rest it has turned away. -->
                <div class="pp-cover pp-front" aria-hidden="true">
                  <svg class="pp-emblem" viewBox="0 0 64 64" focusable="false">
                    <circle cx="32" cy="32" r="29" />
                    <circle cx="32" cy="32" r="23" stroke-dasharray="2 3" />
                    <path d="M32 13v5" />
                    <circle cx="32" cy="12" r="2" />
                    <rect x="21" y="19" width="22" height="17" rx="4" />
                    <circle cx="27.5" cy="27.5" r="2.2" class="pp-emblem-fill" />
                    <circle cx="36.5" cy="27.5" r="2.2" class="pp-emblem-fill" />
                    <path d="M18 50v-4c0-5 4-9 9-9h10c5 0 9 4 9 9v4" />
                  </svg>
                  <span class="pp-front-title">Maker<br>Passport</span>
                  <span class="pp-front-sub">Make with Makey · Maker Faire Kochi</span>
                  <span class="pp-front-shade" />
                </div>
              </div>
            </div>
          </div>
          <MwmMakey scene="mwm-stamp" class="passport-makey" />
        </div>
      </div>

      <div class="stamp-counts" data-reveal>
        <div>
          <h3 class="display-3 counts-title">Every stamp counts</h3>
          <p class="counts-line">Each accepted build moves you up the ladder: a sticker, a button badge, a PCB badge and a Finisher T-shirt. {{ TOP_PRIZE.text }}</p>
        </div>
        <div class="passport-keys">
          <NuxtLink v-if="account?.registered" :to="PASSPORT_LINK" class="key key-red">Open your passport</NuxtLink>
          <NuxtLink v-else :to="REGISTER_LINK" class="key key-red">Get your passport</NuxtLink>
          <a href="#swag" class="key">See the rewards</a>
          <NuxtLink to="/makewithmakey/guide#judging" class="key">How builds are judged</NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The turning cover may swing past the column for a moment; never the page. */
.pp-section {
  overflow-x: clip;
}

.passport-demo {
  container: pp-demo / inline-size;
  margin-top: clamp(1.25rem, 3vw, 2.5rem);
}

.passport-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(8rem, 22%);
  /* Makey stands at the book's foot, as if at the desk it is stamping on. */
  align-items: end;
  gap: 0.75rem;
}

/* ── The book ─────────────────────────────────────────────────────────────
   Two leaves meet at the spine. Each leaf is a blue board (the inside of the
   cover) holding a page; the front cover is a third leaf over the visa page.
   At rest the book lies open and nothing is transformed. */

.pp-cover-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
  margin: 0 0 0.75rem;
  color: var(--field-blue);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.3;
  text-transform: uppercase;
}

.pp-sample-tag {
  padding: 0.125rem 0.5rem;
  background: var(--field-blue);
  color: var(--color-white);
}

.pp-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1rem;
  margin-inline-start: auto;
}

.pp-replay {
  min-block-size: max(44px, 2.75rem);
  padding: 0 0.25rem;
  border: 0;
  background: none;
  color: var(--field-blue);
  font: inherit;
  letter-spacing: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  text-transform: inherit;
  cursor: pointer;
}

/* The 3D book and the HTML book share one cell; the HTML one is hidden while the 3D one plays.
   The cell is 3:2 (the ::before). The 3D slot BLEEDS past it (8% each side, 20% above and below) so a
   lifting page or the stamp never meets the slot's edge; its focus box (data-focus) is exactly the cell,
   so the book is framed as before. The bleed is transparent and takes no input. */
.pp-stack {
  position: relative;
  display: grid;
  /* Fits a laptop screen with its heading line; a little left of centre in its column (owner). */
  inline-size: min(100%, 58svh * 1.5);
  justify-self: center;
  translate: -6% 0;
}

.pp-stack::before {
  content: '';
  grid-area: 1 / 1;
  aspect-ratio: 3 / 2;
}

.pp-stack > .pp-book {
  grid-area: 1 / 1;
}

.pp-stack > .pp-v2 {
  position: absolute;
  inset: -20% -8%;
  pointer-events: none;
}

.pp-book {
  container: pp-book / inline-size;
  /* Room for the boards and the ink shadow. */
  padding: 0 0.625rem 0.875rem 0;
}

.pp-spread {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.pp-leaf {
  position: relative;
  display: grid;
  min-width: 0;
  background: var(--field-blue);
  border: 0.125rem solid var(--pn-ink);
  box-shadow: 0.5rem 0.5rem 0 var(--pn-ink);
}

.pp-leaf-id {
  grid-area: 1 / 1;
  padding: 0.5rem 0 0.5rem 0.5rem;
  border-inline-end: 0;
  border-radius: 0.5rem 0 0 0.5rem;
}

.pp-leaf-visas {
  grid-area: 1 / 2;
  padding: 0.5rem 0.5rem 0.5rem 0;
  border-inline-start: 0;
  border-radius: 0 0.5rem 0.5rem 0;
}

/* Page thickness: fine page edges between each page and its board. */
.pp-leaf::after {
  position: absolute;
  inset-inline: 0.5rem;
  inset-block-end: 0.125rem;
  block-size: 0.3125rem;
  background: repeating-linear-gradient(to bottom, var(--color-white) 0 0.0625rem, #B9B2F2 0.0625rem 0.125rem);
  pointer-events: none;
  content: '';
}

.pp-leaf-id::after { inset-inline-end: 0; }
.pp-leaf-visas::after { inset-inline-start: 0; }

.pp-page {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: clamp(0.75rem, 5cqi, 1.25rem);
  color: var(--pn-ink);
}

/* The gutter: each page darkens toward the spine. */
.pp-page::before {
  position: absolute;
  inset-block: 0;
  inline-size: 1.75rem;
  pointer-events: none;
  content: '';
}

.pp-id {
  border-radius: 0.25rem 0 0 0.25rem;
}

.pp-id::before {
  inset-inline-end: 0;
  background: linear-gradient(to left, rgb(34 34 34 / 0.16), transparent);
}

.pp-visas {
  border-inline-start: 0.0625rem solid rgb(34 34 34 / 0.25);
  border-radius: 0 0.25rem 0.25rem 0;
}

.pp-visas::before {
  inset-inline-start: 0;
  background: linear-gradient(to right, rgb(34 34 34 / 0.12), transparent);
}

/* Shading on the turning identity leaf; invisible at rest. */
.pp-turn-shade {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(to left, rgb(24 24 24 / 0.55), rgb(24 24 24 / 0.2) 60%, rgb(24 24 24 / 0.05));
  opacity: 0;
  pointer-events: none;
}

/* ── Front cover (look in passport-stamp.css) ───────────────────────── */

.pp-cover {
  grid-area: 1 / 2;
  border-inline-start-width: 0.375rem;
  border-radius: 0.25rem 0.625rem 0.625rem 0.25rem;
}

/* ── Identity page ──────────────────────────────────────────────────────── */

.pp-id-body {
  display: grid;
  grid-template-columns: minmax(4rem, 30%) minmax(0, 1fr);
  align-items: start;
  gap: 0.875rem;
}

.pp-photo {
  aspect-ratio: 5 / 6;
  padding: 0.5rem 0.5rem 0;
  border: 0.0625rem solid rgb(43 25 217 / 0.45);
  background: rgb(43 25 217 / 0.07);
}

.pp-photo svg {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  fill: none;
  stroke: var(--field-blue);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.55;
}

.pp-photo .pp-eye {
  fill: var(--field-blue);
  stroke: none;
}

.pp-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem 0.75rem;
  margin: 0;
}

.pp-field-name,
.pp-field-wide {
  grid-column: 1 / -1;
}

.pp-field dt {
  color: var(--pn-label);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.pp-field dd {
  margin: 0.125rem 0 0;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.pp-field .pp-name {
  color: var(--field-blue);
  font: 400 min(1.75rem, 9cqi) / var(--lh-display) var(--font-panel);
  text-transform: uppercase;
}

.pp-no {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.pp-id .pp-mrz {
  margin-top: auto;
  padding-top: 0.5rem;
  border-top: 0.0625rem dashed rgb(34 34 34 / 0.3);
}

/* ── Visa page ──────────────────────────────────────────────────────────── */

.pp-slots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
  /* Stamps scale with the page, so a stacked phone page keeps them inside. */
  --pp-scale: min(0.8125rem, 3.9cqi);
}

.pp-slot {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0 0.5rem;
  min-block-size: 7.5rem;
  padding: 0.375rem 0.5rem;
  border: 0.0625rem solid transparent;
  font-size: 0.8125rem;
  line-height: 1.35;
}

.pp-slot.is-empty {
  border: 0.125rem dashed rgb(43 25 217 / 0.35);
  border-radius: 0.375rem;
}

.pp-slot-week {
  color: var(--field-blue);
}

.pp-slot-status {
  color: var(--pn-ink);
  font-weight: 600;
}

.pp-slot .pp-punch-spot {
  /* Its own row below the week and status, however they wrap, so the ink
     never covers the words. The tool and its shadow centre on it. */
  position: relative;
  display: grid;
  place-items: center;
  flex: 1 0 100%;
  min-block-size: 5.25rem;
}

/* The ink pad waits in the empty corner beside W4 (only seen while punching). */
.pp-sample-pad {
  inset-block-end: clamp(1.25rem, 8cqi, 2.5rem);
  inset-inline-end: clamp(1rem, 10cqi, 3rem);
}

.passport-makey {
  width: 100%;
}

/* ── Every stamp counts ─────────────────────────────────────────────────── */

.stamp-counts {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 1rem 2rem;
  margin-top: clamp(1.75rem, 4vw, 3rem);
  max-width: 72rem;
}

.counts-title {
  color: var(--field-blue);
  line-height: var(--lh-display);
}

.counts-line {
  max-width: 34rem;
  margin: 0.5rem 0 0;
  line-height: 1.5;
}

.passport-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
}

@media (max-width: 58rem) {
  .stamp-counts { grid-template-columns: minmax(0, 1fr); }
}

/* Under ~36rem the spread closes into one column: identity, then stamps,
   with the spine running across between them. */
@container pp-book (max-width: 36rem) {
  .pp-spread { grid-template-columns: minmax(0, 1fr); }
  .pp-leaf-id {
    grid-area: 1 / 1;
    padding: 0.5rem 0.5rem 0;
    border-inline-end: 0.125rem solid var(--pn-ink);
    border-block-end: 0;
    border-radius: 0.5rem 0.5rem 0 0;
  }
  .pp-leaf-visas, .pp-cover { grid-area: 2 / 1; }
  .pp-leaf-visas {
    padding: 0 0.5rem 0.5rem;
    border-inline-start: 0.125rem solid var(--pn-ink);
    border-block-start: 0;
    border-radius: 0 0 0.5rem 0.5rem;
  }
  .pp-leaf-id::after { display: none; }
  .pp-leaf-visas::after { inset-inline: 0.5rem; }
  .pp-cover {
    border-inline-start-width: 0.125rem;
    border-block-start-width: 0.375rem;
    border-radius: 0.25rem 0.25rem 0.625rem 0.625rem;
  }
  .pp-id { border-radius: 0.25rem 0.25rem 0 0; }
  .pp-visas {
    border-inline-start: 0;
    border-block-start: 0.0625rem solid rgb(34 34 34 / 0.25);
    border-radius: 0 0 0.25rem 0.25rem;
  }
  .pp-page::before { inset-inline: 0; inline-size: auto; block-size: 1.25rem; }
  .pp-id::before { inset-block: auto 0; background: linear-gradient(to top, rgb(34 34 34 / 0.14), transparent); }
  .pp-visas::before { inset-block: 0 auto; background: linear-gradient(to bottom, rgb(34 34 34 / 0.1), transparent); }
  .pp-turn-shade { background: linear-gradient(to top, rgb(24 24 24 / 0.55), rgb(24 24 24 / 0.2) 60%, rgb(24 24 24 / 0.05)); }
  .pp-front-shade { background: linear-gradient(to bottom, rgb(10 6 60 / 0.6), rgb(10 6 60 / 0.15) 70%, transparent); }
  .pp-slots { --pp-scale: min(0.8125rem, 4.1cqi); }
}

/* Narrow column: Makey stands under the book instead of squeezing it. */
@container pp-demo (max-width: 40rem) {
  .passport-pair { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .pp-book, .pp-stack { justify-self: stretch; translate: none; }
  /* The 3D book opens top to bottom here (mwm-passport-tall): a portrait cell, capped to the screen. */
  .pp-stack { inline-size: min(100%, 62svh * 8 / 11); justify-self: center; }
  .pp-stack::before { aspect-ratio: 8 / 11; }
  .passport-makey { width: min(11rem, 50%) !important; }
}

@container pp-book (max-width: 20rem) {
  .pp-id-body { grid-template-columns: minmax(0, 1fr); }
  .pp-photo { inline-size: 5rem; }
}
</style>

<style>
/*
 * The passport opening (landing). Final state is the default: an open book
 * with every stamp. All of this runs only with motion allowed and not paused,
 * and only once useReveal (or Replay) has set data-reveal-state, so no-JS,
 * reduced motion and Pause show the open book; pausing mid-way snaps to it.
 *
 * Timeline after the reveal (transform and opacity only):
 *      0ms  closed book, tilted and lifted, centred on its cover
 *    300ms  the cover starts to turn on the spine (800ms); the book slides
 *           to centre the spread and settles flat as it opens
 *   1100ms  cover lands: the identity page is its back
 *    950ms  the ink pad appears beside W4
 *   1150ms  W0 is punched (dab, carry, strike at +390ms), then W1 at 1710ms,
 *           W2 at 2270ms (650ms each)
 *   2920ms  done
 */
@media (prefers-reduced-motion: no-preference) {
  /* Perspective in book widths, so the turn looks the same at every size. */
  html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-spread {
    perspective: 260cqi;
    transform-style: preserve-3d;
  }

  html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) :is(.pp-cover, .pp-leaf-id) {
    backface-visibility: hidden;
  }

  html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-cover {
    transform-origin: left center;
  }

  html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-leaf-id {
    transform-origin: right center;
  }

  /* Closed, waiting below the fold. */
  html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-spread {
    translate: -25% 0;
    rotate: -2.5deg;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-cover {
    visibility: visible;
    transform: rotateY(0deg) translateZ(0.0625rem);
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-leaf-id {
    transform: rotateY(180deg);
  }

  /* Opening. */
  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-spread {
    animation: pp-book-settle 1100ms linear backwards;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-cover {
    animation: pp-cover-turn 800ms cubic-bezier(0.45, 0.05, 0.25, 1) 300ms backwards;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-leaf-id {
    animation: pp-leaf-turn 800ms cubic-bezier(0.45, 0.05, 0.25, 1) 300ms backwards;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-front-shade {
    animation: pp-shade-rise 800ms cubic-bezier(0.45, 0.05, 0.25, 1) 300ms backwards;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-turn-shade {
    animation: pp-shade-fall 800ms cubic-bezier(0.45, 0.05, 0.25, 1) 300ms backwards;
  }

  /* The officer's punch (passport-stamp.css): the stamp dabs the pad, crosses
     the page and strikes 390ms into each punch, 1150 / 1710 / 2270ms; the visa
     page gives 2px at each impact. Nothing of it shows before the reveal. */
  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-visas {
    animation:
      pp-jolt 200ms var(--ease-out) 1540ms,
      pp-jolt 200ms var(--ease-out) 2100ms,
      pp-jolt 200ms var(--ease-out) 2660ms;
  }

  html[data-motion='running'] #rewards .pp-book:not([data-reveal-state='entered']) :is(.pp-tool, .pp-tool-shadow, .pp-pad) {
    animation: none;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-pad {
    animation: pp-pad-show 1970ms linear 950ms both;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-stamp-wrap .pp-ink {
    animation: pp-ink-punch 650ms linear var(--pp-delay, 0ms) backwards;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-stamp-wrap .pp-lift {
    animation: none;
  }

  html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-stamp-wrap .pp-speck {
    animation: pp-speck-punch 650ms linear var(--pp-delay, 0ms) backwards;
  }

  /* Stacked pages: the spine runs across, so the cover turns upward. */
  @container pp-book (max-width: 36rem) {
    /* A stacked leaf is taller than the book is wide: stand further back. */
    html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-spread {
      perspective: 520cqi;
    }

    html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-cover {
      transform-origin: center top;
    }

    html[data-motion='running'] #rewards .pp-book:is([data-reveal-state='pending'], [data-reveal-state='entered']) .pp-leaf-id {
      transform-origin: center bottom;
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-spread {
      translate: 0 0;
      rotate: -1.5deg;
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-cover {
      transform: rotateX(0deg) translateZ(0.0625rem);
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='pending'] .pp-leaf-id {
      transform: rotateX(-180deg);
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-spread {
      animation-name: pp-book-settle-v;
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-cover {
      animation-name: pp-cover-turn-v;
    }

    html[data-motion='running'] #rewards .pp-book[data-reveal-state='entered'] .pp-leaf-id {
      animation-name: pp-leaf-turn-v;
    }
  }
}

/* A turn this short reads best eased in and out; no keyframe overshoots. */
@keyframes pp-book-settle {
  0% { translate: -25% 0; rotate: -2.5deg; scale: 1; }
  27% { translate: -25% 0; rotate: -2.5deg; scale: 1.02; animation-timing-function: cubic-bezier(0.45, 0.05, 0.25, 1); }
  100% { translate: 0 0; rotate: 0deg; scale: 1; }
}

@keyframes pp-book-settle-v {
  0% { rotate: -1.5deg; scale: 1; }
  27% { rotate: -1.5deg; scale: 1.02; animation-timing-function: cubic-bezier(0.45, 0.05, 0.25, 1); }
  100% { rotate: 0deg; scale: 1; }
}

@keyframes pp-leaf-turn {
  from { transform: rotateY(180deg); }
  to { transform: rotateY(0deg); }
}

@keyframes pp-cover-turn-v {
  from { visibility: visible; transform: rotateX(0deg) translateZ(0.0625rem); }
  to { visibility: hidden; transform: rotateX(180deg) translateZ(0.0625rem); }
}

@keyframes pp-leaf-turn-v {
  from { transform: rotateX(-180deg); }
  to { transform: rotateX(0deg); }
}

</style>
