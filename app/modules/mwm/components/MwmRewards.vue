<script setup lang="ts">
import { stampDate } from '~~/shared/mwm/stampDate'
import { TOP_PRIZE, WEEKS } from '~~/shared/mwm/schedule'
import { PASSPORT_LINK, REGISTER_LINK, useMwmAccount } from '../composables/useMwmAccount'
import MwmMakey from './MwmMakey.vue'
import { mrzLines } from './passport/mrz'

const { account } = useMwmAccount()
const { view, mounted } = useMotion()

/**
 * The WebGL booklet (`mwm-passport`) shows a matching static 3D poster until its first frame draws;
 * the HTML book below uses the same pages and palette, stays visually hidden for screen readers,
 * and only becomes visible when WebGL is unavailable, under Save-Data, or with reduced motion.
 */
const PASSPORT_SIZES = '(min-width: 1600px) 58vw, (min-width: 1180px) 70vw, 85vw'
const live = ref(false)
const unavailable = ref(false)
const fallback = computed(() => unavailable.value || view.value === 'reduced')
const book3d = ref<{ action(name: string): string | null } | null>(null)
/**
 * In a column of 40rem or less (the CSS container query) the book's cell is portrait, and the 3D book
 * is the notepad layout that opens top to bottom. Measure before mounting ThreeSceneSlot so narrow
 * screens mount `mwm-passport-tall` directly without discarding a wide slot first.
 */
const demo = ref<HTMLElement | null>(null)
const tall = ref(false)
const slotReady = ref(false)
let ro: ResizeObserver | null = null
onMounted(() => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const updateSize = (width: number) => {
    const next = width <= 40 * rem
    if (slotReady.value && next !== tall.value) live.value = false
    tall.value = next
  }
  updateSize(demo.value!.getBoundingClientRect().width)
  slotReady.value = true
  ro = new ResizeObserver(([e]) => { if (e) updateSize(e.contentRect.width) })
  ro.observe(demo.value!)
})
onBeforeUnmount(() => ro?.disconnect())

const bookStatus = ref('')
/** Page by hand (the book also turns on a tap: left half back, right half on). Stops the autoplay. */
function page(name: 'prev' | 'next') {
  bookStatus.value = book3d.value?.action(name) ?? ''
}

function replay() {
  if (live.value) bookStatus.value = book3d.value?.action('replay') ?? ''
}

// Match the 3D Makey sample passport's exact data page, tints, inks and stamps.
const dataRows: readonly [string, string][] = [
  ['Type / Code', 'P · MWM'],
  ['Surname', 'MAKEY'],
  ['Given names', 'THE ROBOT'],
  ['Passport no.', 'MWM-27-00001'],
  ['Designation', 'MASCOT · MAKER'],
  ['Home district', 'ERNAKULAM'],
  ['Date of issue', '01 DEC 2026'],
]

const sampleMrz = mrzLines({
  name: 'Makey',
  passportNumber: 'MWM-27-00001',
  handle: 'makey',
  issued: '2026-12-01',
  expires: '2027-02-06',
})

const WEEK_STYLES = [
  { tint: 'rgb(232 201 195 / 0.34)', ink: '#B0161E', tilt: '-7deg' },
  { tint: 'rgb(214 227 200 / 0.38)', ink: '#1D6644', tilt: '10deg' },
  { tint: 'rgb(217 208 232 / 0.36)', ink: '#57288A', tilt: '-3.5deg' },
  { tint: 'rgb(201 220 230 / 0.36)', ink: '#145B78', tilt: '7deg' },
] as const

const sampleWeeks = WEEKS.filter(w => w.id > 0).map((week, i) => ({
  week: week.id,
  folio: 2 + i,
  title: week.short.toUpperCase(),
  date: stampDate(week.opens).slice(0, 6),
  tint: WEEK_STYLES[i]!.tint,
  ink: WEEK_STYLES[i]!.ink,
  tilt: WEEK_STYLES[i]!.tilt,
  arcId: `pp-stamp-arc-${week.id}`,
}))
</script>

<template>
  <section id="rewards" class="field field-yellow pp-section" aria-labelledby="rewards-title">
    <div class="wrap">
      <div id="passport" class="hbox mwm-anchor" data-reveal><h2 id="rewards-title" class="display-2">Your passport</h2></div>
      <div ref="demo" class="passport-demo">
        <p class="pp-cover-line">
          <span>Maker Passport <span aria-hidden="true">·</span> Make with Makey <span aria-hidden="true">·</span> Maker Faire Kochi</span>
          <span class="pp-sample-tag">Sample</span>
          <span v-if="mounted && view === 'running' && live" class="pp-keys">
            <button type="button" class="pp-replay" @click="page('prev')">Previous page</button>
            <button type="button" class="pp-replay" @click="page('next')">Next page</button>
            <button type="button" class="pp-replay" @click="replay">Replay</button>
          </span>
          <span class="visually-hidden" role="status">{{ bookStatus }}</span>
        </p>
        <div class="passport-pair">
          <div class="pp-stack" :class="{ 'is-fallback': fallback }">
            <ThreeSceneSlot
              v-if="slotReady"
              ref="book3d"
              :key="tall ? 'tall' : 'wide'"
              :scene="tall ? 'mwm-passport-tall' : 'mwm-passport'"
              poster="/img/scenes/mwm-passport"
              :phone-media="tall ? 'all' : 'not all'"
              :sizes="PASSPORT_SIZES"
              separate-phone-poster
              class="pp-v2"
              :class="{ 'is-fallback': fallback }"
              data-focus="0.069 0.931 0.143 0.857"
              input-host=".pp-stack"
              aria-hidden="true"
              @playable="live = $event"
              @unavailable="live = false; unavailable = true"
            />
            <picture v-else class="pp-v2 pp-poster-ssr" :class="{ 'is-fallback': fallback }" aria-hidden="true">
              <source media="(max-width: 680px)" type="image/avif" srcset="/img/scenes/mwm-passport-768.avif">
              <source media="(max-width: 680px)" type="image/webp" srcset="/img/scenes/mwm-passport-768.webp">
              <source type="image/avif" srcset="/img/scenes/mwm-passport-1440.avif 1440w, /img/scenes/mwm-passport-2160.avif 2160w" :sizes="PASSPORT_SIZES">
              <source type="image/webp" srcset="/img/scenes/mwm-passport-1440.webp 1440w, /img/scenes/mwm-passport-2160.webp 2160w" :sizes="PASSPORT_SIZES">
              <img src="/img/scenes/mwm-passport-1440.webp" alt="" loading="lazy" decoding="async">
            </picture>

            <!-- Non-3D HTML twin of the new passport pages: accessible source for screen readers,
                 and the visible book when WebGL is unavailable, Save-Data is on, or motion is reduced. -->
            <div class="pp-book" :class="{ 'visually-hidden': !fallback }" role="group" aria-label="Sample maker passport">
              <div class="pp-spread">
                <div class="pp-page pp-data">
                  <header class="pp-page-head">
                    <span class="pp-page-title">PASSPORT</span>
                    <span class="pp-page-sub">MAKE WITH MAKEY · MAKER FAIRE KOCHI</span>
                    <span class="pp-page-ml" lang="ml">പാസ്‌പോർട്ട്</span>
                  </header>

                  <div class="pp-data-body">
                    <img class="pp-portrait" src="/img/passport/makey-photo.webp" alt="Makey the robot" width="350" height="450" loading="lazy" decoding="async">
                    <dl class="pp-fields">
                      <div v-for="[label, value] in dataRows" :key="label" class="pp-field">
                        <dt>{{ label }}</dt>
                        <dd :class="{ 'pp-no': label === 'Passport no.' }">{{ value }}</dd>
                      </div>
                    </dl>
                  </div>

                  <div class="pp-data-sign-row" aria-hidden="true">
                    <div class="pp-signature">
                      <span class="pp-sign-mark">Makey</span>
                      <span class="pp-sign-rule" />
                      <span class="pp-sign-label">Holder’s signature</span>
                    </div>
                    <img class="pp-ghost" src="/img/passport/makey-photo.webp" alt="" width="350" height="450" loading="lazy" decoding="async">
                  </div>

                  <p class="pp-mrz" aria-hidden="true">
                    <span v-for="(line, i) in sampleMrz" :key="i">{{ line }}</span>
                  </p>
                </div>

                <div class="pp-page pp-visas">
                  <header class="pp-page-head">
                    <span class="pp-page-title">VISAS</span>
                    <span class="pp-page-sub">MAKE WITH MAKEY · MAKER FAIRE KOCHI</span>
                  </header>

                  <ol class="pp-weeks" aria-label="Sample challenge week stamps" role="list">
                    <li
                      v-for="w in sampleWeeks"
                      :key="w.week"
                      class="pp-week-card"
                      :style="{ '--pp-tint': w.tint, '--pp-ink': w.ink, '--pp-tilt': w.tilt }"
                    >
                      <div class="pp-week-head">
                        <span class="pp-week-num">WEEK {{ w.week }}</span>
                        <span class="pp-week-name">{{ w.title }}</span>
                      </div>
                      <span class="visually-hidden">Accepted {{ w.date }}</span>
                      <div class="pp-stamp-slot" aria-hidden="true">
                        <svg class="pp-stamp-svg" viewBox="0 0 100 100" focusable="false">
                          <defs>
                            <path :id="w.arcId" d="M 12 50 A 38 38 0 1 1 88 50 A 38 38 0 1 1 12 50" />
                          </defs>
                          <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="2.8" />
                          <circle cx="50" cy="50" r="31" fill="none" stroke="currentColor" stroke-width="1.3" />
                          <text class="pp-stamp-arc" fill="currentColor" dominant-baseline="central">
                            <textPath :href="`#${w.arcId}`" startOffset="25%" text-anchor="middle">WEEK {{ w.week }} · ACCEPTED</textPath>
                          </text>
                          <text x="50" y="55" text-anchor="middle" class="pp-stamp-date" fill="currentColor">{{ w.date }}</text>
                        </svg>
                      </div>
                      <span class="pp-folio" aria-hidden="true">{{ w.folio }}</span>
                    </li>
                  </ol>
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

/* The 3D book and the HTML book share one cell; the HTML one is hidden unless 3D is unavailable or reduced.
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

.pp-stack > .pp-v2.is-fallback {
  visibility: hidden;
}

.pp-poster-ssr img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ── HTML fallback: matches the new 3D passport pages ─────────────────── */

.pp-book {
  container: pp-book / inline-size;
  display: grid;
  min-width: 0;
  align-self: center;
  color: #26306B;
}

.pp-book:not(.visually-hidden) {
  inline-size: 100%;
}

.pp-spread {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-width: 0;
  border-radius: 0.625rem;
  box-shadow:
    0 14px 30px rgb(110 82 14 / 0.22),
    0 3px 10px rgb(110 82 14 / 0.14);
  overflow: hidden;
  background: #FAF1DA;
}

.pp-page {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: clamp(0.625rem, 4cqi, 1rem);
  min-width: 0;
  padding: clamp(0.875rem, 6cqi, 1.5rem);
  background-color: #FAF1DA;
  background-image: linear-gradient(var(--pp-page-tint, transparent), var(--pp-page-tint, transparent));
  isolation: isolate;
}

/* Soft guilloché watermark matching passport.ts globalAlpha = 0.22. */
.pp-page::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url('/img/passport/guilloche.svg') center / 100% 100% no-repeat;
  opacity: 0.22;
  pointer-events: none;
  content: '';
}

/* The spine crease: soft occlusion darkening into the centre fold. */
.pp-page::after {
  position: absolute;
  inset-block: 0;
  z-index: 1;
  inline-size: clamp(1rem, 9cqi, 2rem);
  pointer-events: none;
  content: '';
}

.pp-data {
  --pp-page-tint: rgb(185 214 230 / 0.2);
}

.pp-data::after {
  inset-inline-end: 0;
  background: linear-gradient(to left, rgb(38 48 107 / 0.16), rgb(38 48 107 / 0.05) 45%, transparent);
}

.pp-visas {
  --pp-page-tint: rgb(250 241 218 / 0.25);
  border-inline-start: 1px solid rgb(38 48 107 / 0.18);
}

.pp-visas::after {
  inset-inline-start: 0;
  background: linear-gradient(to right, rgb(38 48 107 / 0.14), rgb(38 48 107 / 0.04) 45%, transparent);
}

.pp-page-head {
  display: flex;
  flex-direction: column;
  gap: 0.1875rem;
}

.pp-page-title {
  font: 400 clamp(0.95rem, 6.2cqi, 1.35rem) / 1.05 'Dela Gothic One', 'Arial Black', sans-serif;
  letter-spacing: 0.08em;
  color: #26306B;
}

.pp-page-sub {
  font: 700 clamp(0.5rem, 2.7cqi, 0.625rem) / 1.2 Inter, system-ui, sans-serif;
  letter-spacing: 0.12em;
  color: #5A628F;
}

.pp-page-ml {
  margin-top: 0.125rem;
  font: 600 clamp(0.625rem, 3.3cqi, 0.75rem) / 1.3 'Noto Sans Malayalam', sans-serif;
  font-style: normal;
  color: #5A628F;
}

/* Data page */
.pp-data-body {
  display: grid;
  grid-template-columns: 36% minmax(0, 1fr);
  align-items: start;
  gap: clamp(0.5rem, 3.5cqi, 0.875rem);
}

.pp-portrait {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 35 / 45;
  object-fit: cover;
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent);
}

.pp-fields {
  display: grid;
  gap: clamp(0.25rem, 2cqi, 0.45rem);
  margin: 0;
}

.pp-field dt {
  font: 600 clamp(0.45rem, 2.4cqi, 0.5625rem) / 1.15 Inter, system-ui, sans-serif;
  color: #5A628F;
}

.pp-field dd {
  margin: 0.0625rem 0 0;
  font: 700 clamp(0.6rem, 3.6cqi, 0.78rem) / 1.18 Inter, system-ui, sans-serif;
  color: #26306B;
  overflow-wrap: anywhere;
}

.pp-no {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
}

.pp-data-sign-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: auto;
}

.pp-signature {
  display: flex;
  flex-direction: column;
  width: 58%;
}

.pp-sign-mark {
  padding-inline-start: 0.35rem;
  font: 400 clamp(1.1rem, 8cqi, 1.75rem) / 1 cursive;
  color: #26306B;
}

.pp-sign-rule {
  block-size: 1px;
  margin-top: 0.125rem;
  background: rgb(38 48 107 / 0.5);
}

.pp-sign-label {
  margin-top: 0.25rem;
  font: 600 clamp(0.45rem, 2.3cqi, 0.5625rem) / 1.2 Inter, system-ui, sans-serif;
  color: #5A628F;
}

.pp-ghost {
  display: block;
  width: 19%;
  height: auto;
  aspect-ratio: 35 / 45;
  object-fit: cover;
  opacity: 0.2;
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent);
}

.pp-mrz {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  margin: 0.125rem 0 0;
  font: 500 clamp(0.42rem, 2.95cqi, 0.65rem) / 1.25 'OCR B', Menlo, Consolas, monospace;
  letter-spacing: 0.03em;
  color: #1f2230;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: clip;
}

/* Visas page: 2x2 grid matching the four tinted week pages and circular stamps */
.pp-weeks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(0.375rem, 2.8cqi, 0.625rem);
  flex: 1;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pp-week-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: clamp(0.375rem, 2.8cqi, 0.625rem);
  border-radius: 0.375rem;
  border: 1px solid rgb(38 48 107 / 0.12);
  background: var(--pp-tint);
}

.pp-week-head {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.pp-week-num {
  font: 800 clamp(0.5rem, 2.9cqi, 0.6875rem) / 1.15 Inter, system-ui, sans-serif;
  letter-spacing: 0.08em;
  color: #26306B;
}

.pp-week-name {
  font: 700 clamp(0.42rem, 2.2cqi, 0.5625rem) / 1.2 Inter, system-ui, sans-serif;
  letter-spacing: 0.08em;
  color: #5A628F;
}

.pp-stamp-slot {
  display: grid;
  place-items: center;
  flex: 1;
  margin: clamp(0.25rem, 2cqi, 0.5rem) auto;
  inline-size: min(100%, 7rem);
  aspect-ratio: 1;
  border: 1.5px dashed rgb(38 48 107 / 0.32);
  border-radius: 50%;
}

.pp-stamp-svg {
  display: block;
  width: 88%;
  height: 88%;
  color: var(--pp-ink);
  opacity: 0.86;
  transform: rotate(var(--pp-tilt));
  mix-blend-mode: multiply;
}

.pp-stamp-arc {
  font: 800 7.2px Inter, system-ui, sans-serif;
  letter-spacing: 0.08em;
}

.pp-stamp-date {
  font: 900 16px Inter, system-ui, sans-serif;
  letter-spacing: 0.03em;
}

.pp-folio {
  align-self: flex-end;
  font: 700 clamp(0.45rem, 2.4cqi, 0.5625rem) / 1 Inter, system-ui, sans-serif;
  color: #26306B;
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

/* Under ~36rem the spread stacks vertically with the spine across the middle. */
@container pp-book (max-width: 36rem) {
  .pp-spread { grid-template-columns: minmax(0, 1fr); }
  .pp-page::after { inset-inline: 0; inline-size: auto; block-size: 1.25rem; }
  .pp-data::after {
    inset-block: auto 0;
    background: linear-gradient(to top, rgb(38 48 107 / 0.14), transparent);
  }
  .pp-visas {
    border-inline-start: 0;
    border-block-start: 1px solid rgb(38 48 107 / 0.18);
  }
  .pp-visas::after {
    inset-block: 0 auto;
    background: linear-gradient(to bottom, rgb(38 48 107 / 0.12), transparent);
  }
}

/* Narrow column: Makey stands under the book instead of squeezing it. */
@container pp-demo (max-width: 40rem) {
  .passport-pair { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .pp-book, .pp-stack { justify-self: stretch; translate: none; }
  /* The 3D book opens top to bottom here (mwm-passport-tall): a portrait cell, capped to the screen. */
  .pp-stack:not(.is-fallback) { inline-size: min(100%, 62svh * 8 / 11); justify-self: center; }
  .pp-stack:not(.is-fallback)::before { aspect-ratio: 8 / 11; }
  .pp-stack.is-fallback::before { display: none; }
  .pp-spread { grid-template-columns: minmax(0, 1fr); }
  .pp-page::after { inset-inline: 0; inline-size: auto; block-size: 1.25rem; }
  .pp-data::after {
    inset-block: auto 0;
    background: linear-gradient(to top, rgb(38 48 107 / 0.14), transparent);
  }
  .pp-visas {
    border-inline-start: 0;
    border-block-start: 1px solid rgb(38 48 107 / 0.18);
  }
  .pp-visas::after {
    inset-block: 0 auto;
    background: linear-gradient(to bottom, rgb(38 48 107 / 0.12), transparent);
  }
  .passport-makey { width: min(11rem, 50%) !important; }
}
</style>
