<script setup lang="ts">
/**
 * One page of the maker passport, by name. The book draws each page once in place; a turning
 * leaf draws `clone` copies (inert, aria-hidden) on its faces while it moves.
 *
 * Bilingual labels (English / Malayalam) as on a real data page. Values are plain type, the way a
 * passport printer sets them; the campaign display face is kept for the cover and the page heads.
 */
import { REWARDS, TOP_PRIZE, CLAIM_NOTE } from '~~/shared/mwm/schedule'
import { EVENT } from '~~/shared/faire'
import { stampDate } from '~~/shared/mwm/stampDate'
import MwmSwag from '../MwmSwag.vue'
import StampMark from './StampMark.vue'
import { mrzLines } from './mrz'
import { stampVars } from './punch'
import { FOLIO, PASSPORT, type PageName } from './context'

const props = withDefaults(defineProps<{ page: PageName, clone?: boolean }>(), { clone: false })
const NuxtLink = resolveComponent('NuxtLink')
const ctx = inject(PASSPORT)!
const b = ctx.book

const FULL = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
/** "01 DEC 2026", built from parts like stampDate (workerd and browsers format differently). */
const fullDate = (iso: string) => {
  const parts = FULL.formatToParts(new Date(iso))
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  return `${get('day')} ${get('month').slice(0, 3).toUpperCase()} ${get('year')}`
}
const VALID_UNTIL = EVENT.rangeEnd.iso
const fields = computed(() => [
  { en: 'Handle', ml: null, value: b.value.handle && `@${b.value.handle}` },
  { en: 'Maker type', ml: 'വിഭാഗം', value: b.value.designation },
  { en: 'Home district', ml: 'ജില്ല', value: b.value.location },
  { en: 'Place of issue', ml: 'നൽകിയ സ്ഥലം', value: b.value.place },
  { en: 'Date of issue', ml: 'നൽകിയ തീയതി', value: b.value.issued && fullDate(b.value.issued) },
  { en: 'Valid until', ml: 'കാലാവധി', value: fullDate(`${VALID_UNTIL}T12:00:00+05:30`) },
].filter(f => f.value))
const mrz = computed(() => mrzLines({ name: b.value.name, passportNumber: b.value.passportNumber, handle: b.value.handle, issued: b.value.issued, expires: VALID_UNTIL }))

/**
 * Where each week's stamp lands on the visa page: a composed page, like a well-used passport
 * (left, top, width as % of the stamp field; a base angle). Each stamp then adds its own seeded tilt.
 */
const SLOTS = [
  { x: 3, y: 2, w: 52, r: -5 },
  { x: 57, y: 0, w: 41, r: 7 },
  { x: 1, y: 37, w: 54, r: 3 },
  { x: 52, y: 39, w: 47, r: -6 },
  { x: 25, y: 64, w: 41, r: -9 },
] as const
const slotStyle = (week: number, id: string | undefined, office: boolean) => {
  const s = SLOTS[week]!
  const jitter = stampVars(id ?? `slot-${week}`)['--pp-rot'] // -7..+7deg, seeded
  const w = office ? s.w * 0.78 : s.w
  return {
    left: `${s.x + (s.w - w) / 2}%`,
    top: `${s.y + (office ? 6 : 0)}%`,
    width: `${w}%`,
    rotate: `calc(${s.r}deg + ${jitter} * 0.5)`,
  }
}
const statusText = { pending_review: 'in review', requires_action: 'action required', rejected: 'not accepted', accepted: 'accepted' } as const

const visas = ref<HTMLElement | null>(null)
if (!props.clone) watchEffect(() => { if (props.page === 'visas') ctx.visasEl.value = visas.value })
</script>

<template>
  <section class="ppp" :class="`ppp--${page}`" :inert="clone || undefined" :aria-hidden="clone || undefined"
    :aria-label="clone ? undefined : { data: 'Identity page', visas: 'Visa stamps', endorse: 'Endorsements', notes: 'Observations' }[page]">
    <!-- ── Data page ─────────────────────────────────────────────── -->
    <template v-if="page === 'data'">
      <!-- The issuer line, where a real data page names its country. -->
      <div class="ppp-issuer-head" aria-hidden="true">
        <svg class="ppp-crest" viewBox="0 0 64 64" focusable="false">
          <circle cx="32" cy="32" r="29" />
          <circle cx="32" cy="32" r="23.5" stroke-dasharray="1.4 1.8" />
          <path d="M21.5 42V22h5l5.5 8.6L37.5 22h5v20h-4.6V30.2L32 39l-5.9-8.8V42Z" class="fill" />
        </svg>
        <span><strong>Make with Makey</strong><small>Maker Faire Kochi 2027</small></span>
        <span class="ppp-doc-title">Passport <i lang="ml">പാസ്‌പോർട്ട്</i></span>
      </div>
      <div class="ppp-docrow">
        <div><span class="ppp-label">Type <i lang="ml">തരം</i></span><span class="ppp-value">P</span></div>
        <div><span class="ppp-label">Code <i lang="ml">കോഡ്</i></span><span class="ppp-value">MWM</span></div>
        <div class="ppp-docno"><span class="ppp-label">Passport no. <i lang="ml">പാസ്‌പോർട്ട് നമ്പർ</i></span><span class="ppp-value ppp-number">{{ b.passportNumber }}</span></div>
      </div>
      <div class="ppp-id" :class="{ 'has-ghost': b.photoUrl }">
        <component :is="b.photoEditable && !clone ? 'button' : 'div'" :type="b.photoEditable && !clone ? 'button' : undefined"
          class="ppp-photo" :class="{ 'is-key': b.photoEditable && !clone }" @click="b.photoEditable && !clone && ctx.addPhoto()">
          <span class="ppp-photo-frame">
            <img v-if="b.photoUrl" :src="b.photoUrl" alt="" referrerpolicy="no-referrer" decoding="async">
            <svg v-else viewBox="0 0 60 72" focusable="false" aria-hidden="true">
              <path d="M30 6v7" /><circle cx="30" cy="5" r="2.6" />
              <rect x="15" y="13" width="30" height="24" rx="6" />
              <circle cx="24" cy="25" r="3.2" class="eye" /><circle cx="36" cy="25" r="3.2" class="eye" />
              <path d="M25 31.5h10" /><path d="M26 37v5h8v-5" />
              <path d="M8 72v-14c0-9 7-16 16-16h12c9 0 16 7 16 16v14" />
            </svg>
          </span>
          <span v-if="b.photoEditable" class="ppp-photo-action">{{ b.photoUrl ? 'Change photo' : 'Add your photo' }}</span>
        </component>
        <dl class="ppp-fields">
          <div class="ppp-name">
            <dt class="ppp-label">Name <i lang="ml">പേര്</i></dt>
            <dd><h2 class="ppp-name-value" :class="{ long: b.name.length > 28 }">{{ b.name }}</h2></dd>
          </div>
          <div v-for="f in fields" :key="f.en">
            <dt class="ppp-label">{{ f.en }} <i v-if="f.ml" lang="ml">{{ f.ml }}</i></dt>
            <dd class="ppp-value">{{ f.value }}</dd>
          </div>
        </dl>
        <!-- The ghost image: a small faded repeat of the photo, as on real data pages. -->
        <img v-if="b.photoUrl" class="ppp-ghost" :src="b.photoUrl" alt="" aria-hidden="true" referrerpolicy="no-referrer" decoding="async">
      </div>
      <div class="ppp-signature" aria-hidden="true">
        <span class="ppp-label">Holder’s signature <i lang="ml">ഒപ്പ്</i></span>
      </div>
      <p class="ppp-mrz" aria-hidden="true"><span v-for="line in mrz" :key="line">{{ line }}</span></p>
    </template>

    <!-- ── Visa page ─────────────────────────────────────────────── -->
    <template v-else-if="page === 'visas'">
      <header class="ppp-head">
        <h3>Visas <i lang="ml">വിസ</i></h3>
        <p v-if="!b.disqualified"><strong>{{ b.milestone }} of 4</strong> {{ b.published ? 'published' : 'accepted' }}</p>
      </header>
      <div ref="visas" class="ppp-field">
        <template v-for="w in ctx.weeks.value" :key="w.id">
          <component :is="w.stamp && b.published && !clone ? NuxtLink : 'div'" v-if="w.stamp || (w.state && !b.published)"
            class="ppp-slot" :class="{ 'is-pressing': w.stamp && ctx.pressing.value.has(w.stamp.entry_id) }"
            :to="w.stamp && b.published && !clone ? `/makewithmakey/entry/${w.stamp.entry_id}` : undefined"
            :aria-label="w.stamp && b.published && !clone ? `Week ${w.id}: ${w.title}, published build` : undefined"
            :style="slotStyle(w.id, w.stamp?.entry_id, !w.stamp)">
            <StampMark v-if="w.stamp" :week="w.id" :title="w.title" :seed-id="w.stamp.entry_id"
              :date="w.stamp.stamped_at ? stampDate(new Date(w.stamp.stamped_at)) : ''"
              :pressing="!clone && ctx.pressing.value.has(w.stamp.entry_id)"
              :style="{ '--ppm-delay': ctx.pressDelay.value.get(w.stamp.entry_id) }"
              @done="ctx.pressed(w.stamp!.entry_id)" />
            <StampMark v-else-if="w.state && w.state !== 'accepted'" :week="w.id" :kind="w.state" :seed-id="`state-${w.id}`" />
            <span v-if="w.stamp && ctx.newIds.value.has(w.stamp.entry_id) && !clone" class="ppp-new" aria-hidden="true">New</span>
          </component>
        </template>
        <p v-if="b.published && !ctx.weeks.value.some(w => w.stamp)" class="ppp-empty">No stamps have been published yet.</p>
        <p v-else-if="!b.published && !b.disqualified && !ctx.weeks.value.some(w => w.stamp || w.state)" class="ppp-empty">
          A stamp lands here for every build a reviewer accepts.
          <NuxtLink v-if="!clone" to="/makewithmakey/challenges/0">Browse the challenges</NuxtLink>
        </p>
      </div>
      <ol v-if="!clone" class="visually-hidden">
        <li v-for="w in ctx.weeks.value" :key="w.id">
          Week {{ w.id }}, {{ w.title }}:
          <template v-if="w.stamp">stamped<template v-if="w.stamp.stamped_at"> {{ fullDate(w.stamp.stamped_at) }}</template><template v-if="ctx.newIds.value.has(w.stamp.entry_id)">, new</template>.</template>
          <template v-else-if="w.state && !b.published">{{ statusText[w.state] }}.</template>
          <template v-else>no stamp.</template>
        </li>
      </ol>
    </template>

    <!-- ── Endorsements ──────────────────────────────────────────── -->
    <template v-else-if="page === 'endorse'">
      <header class="ppp-head"><h3>Endorsements <i lang="ml">അംഗീകാരങ്ങൾ</i></h3></header>
      <ol class="ppp-endorse">
        <li v-for="(r, i) in REWARDS" :key="r.builds" :class="{ earned: !b.disqualified && b.milestone >= r.builds }">
          <span class="ppp-endorse-no">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="ppp-endorse-text">
            <strong>{{ r.reward }}</strong>
            <span>{{ r.detail }}</span>
            <span v-if="!b.disqualified && b.milestone >= r.builds" class="visually-hidden">Earned.</span>
          </span>
          <!-- Earned swag is stuck onto the page, a little crooked. -->
          <span v-if="!b.disqualified && b.milestone >= r.builds" class="ppp-sticker" :style="{ rotate: `${[-8, 6, -4, 9][i]}deg` }" aria-hidden="true">
            <MwmSwag :kind="r.swag" />
          </span>
        </li>
        <li class="ppp-special">
          <span class="ppp-endorse-no">★</span>
          <span class="ppp-endorse-text"><strong>Special endorsement: {{ TOP_PRIZE.reward }}</strong><span>{{ TOP_PRIZE.text }}</span></span>
        </li>
      </ol>
      <div v-if="b.disqualified" class="ppp-withheld">
        <StampMark :week="0" kind="withheld" seed-id="withheld" />
      </div>
    </template>

    <!-- ── Observations ──────────────────────────────────────────── -->
    <template v-else>
      <header class="ppp-head"><h3>Observations <i lang="ml">കുറിപ്പുകൾ</i></h3></header>
      <ol class="ppp-notes">
        <li>{{ CLAIM_NOTE }}</li>
        <li>Make with Makey zone, {{ EVENT.name }}, {{ EVENT.dateLabel }}, {{ EVENT.venueLabel }}, {{ EVENT.placeLocality }}. {{ EVENT.admissionLabel }}.</li>
        <li v-if="b.finisher && !b.published">Finishers can demo their builds in the Make with Makey zone at Maker Faire Kochi.</li>
        <li>Valid for the Make with Makey sprint and {{ EVENT.name }}. Not a travel document.</li>
      </ol>
      <div class="ppp-issuer" aria-hidden="true">
        <!-- Blind-embossed seal: pressed into the paper, no ink. -->
        <svg class="ppp-seal" viewBox="0 0 64 64" focusable="false">
          <circle cx="32" cy="32" r="30" />
          <circle cx="32" cy="32" r="24" stroke-dasharray="1.5 2.5" />
          <path d="M21.5 42V22h5l5.5 8.6L37.5 22h5v20h-4.6V30.2L32 39l-5.9-8.8V42Z" />
        </svg>
        <div class="ppp-sign">
          <!-- Makey's signature: one quick stroke. -->
          <svg viewBox="0 0 120 36" focusable="false"><path d="M4 26c6-14 10-20 12-12s2 14 6 4 8-16 10-6-2 14 4 6 10-12 14-4c3 6 8 2 12-2 6-6 10-2 14 0 8 4 20-2 38-8" /></svg>
          <span>Issuing officer · Makey</span>
        </div>
      </div>
    </template>

    <footer class="ppp-folio" aria-hidden="true">{{ FOLIO[page] }}</footer>
  </section>
</template>

<style>
/* Unscoped so leaf clones and the book share it; everything is prefixed .ppp. */
.ppp {
  --pp-paper: #FBF8F0;
  --pp-ink: #1F2033;
  --pp-blue: #2B19D9;
  container: pp-page / inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75em;
  min-inline-size: 0;
  aspect-ratio: 88 / 125;
  /* % padding follows the page's own width (cqi here would read the book, not the page). */
  padding: 6.5% 6% 9.5%;
  background:
    url('/img/passport/guilloche.svg') center / 100% 100% no-repeat,
    radial-gradient(120% 90% at 50% 45%, #FFFDF6, transparent 70%),
    var(--pp-paper);
  color: var(--pp-ink);
  font-family: var(--font-readout);
  overflow-wrap: anywhere;
}
/* The guilloché is printed faint; the image is one colour at full strength. */
.ppp::before {
  position: absolute;
  inset: 0;
  background: var(--pp-paper);
  opacity: 0.88;
  pointer-events: none;
  content: '';
}
.ppp > * { position: relative; }
/* Never squeeze a block (the MRZ lost its second line): a page with more to say grows taller instead. */
.ppp > :not(.ppp-field) { flex-shrink: 0; }
.ppp i[lang='ml'] {
  font-family: var(--font-malayalam);
  font-style: normal;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
}
.ppp-label {
  display: block;
  color: #5B5D78;
  font-size: clamp(0.5625rem, 2.6cqi, 0.6875rem);
  font-weight: 600;
  letter-spacing: 0.06em;
  line-height: 1.25;
  text-transform: uppercase;
}
.ppp-label i { margin-inline-start: 0.25em; opacity: 0.85; }
.ppp-value {
  display: block;
  margin: 0.0625rem 0 0;
  font-size: clamp(0.75rem, 4cqi, 1.0625rem);
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1.25;
  text-transform: uppercase;
}
.ppp-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.125rem 0.75rem;
  padding-block-end: 0.375rem;
  border-block-end: 0.0625rem solid rgb(43 25 217 / 0.3);
}
.ppp-head h3 {
  margin: 0;
  color: var(--pp-blue);
  font: 400 clamp(0.875rem, 5cqi, 1.125rem) / 1.1 var(--font-panel);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.ppp-head h3 i { margin-inline-start: 0.375em; font-size: 0.8em; }
.ppp-head p { margin: 0; color: #5B5D78; font-size: clamp(0.6875rem, 3cqi, 0.8125rem); }
.ppp-head strong { color: var(--pp-ink); }
.ppp-folio {
  position: absolute;
  inset-block-end: clamp(0.5rem, 3cqi, 0.875rem);
  color: #6B6D88;
  font: 600 0.6875rem / 1 var(--font-readout);
  letter-spacing: 0.1em;
}
.ppp:is(.ppp--data, .ppp--endorse) .ppp-folio { inset-inline-start: 6.38cqi; }
.ppp:is(.ppp--visas, .ppp--notes) .ppp-folio { inset-inline-end: 6.38cqi; }

/* ── Data page ── */
.ppp-issuer-head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.625rem;
  color: var(--pp-blue);
}
.ppp-crest { inline-size: clamp(1.75rem, 11cqi, 2.75rem); fill: none; stroke: currentColor; stroke-width: 2; }
.ppp-crest .fill { fill: currentColor; stroke: none; }
.ppp-issuer-head strong { display: block; font: 400 clamp(0.75rem, 4.2cqi, 1rem) / 1.1 var(--font-panel); letter-spacing: 0.04em; text-transform: uppercase; }
.ppp-issuer-head small { display: block; margin-top: 0.125rem; color: #5B5D78; font-size: clamp(0.5625rem, 2.6cqi, 0.6875rem); font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.ppp-doc-title { display: grid; justify-items: end; font: 400 clamp(0.875rem, 5.4cqi, 1.25rem) / 1 var(--font-panel); letter-spacing: 0.06em; text-transform: uppercase; }
.ppp-doc-title i { margin-top: 0.25rem; font-size: 0.6em; }
.ppp-signature { margin-block-start: clamp(0.25rem, 3cqi, 1rem); padding-block-start: clamp(1.75rem, 11cqi, 3rem); }
.ppp-signature .ppp-label { padding-block-start: 0.25rem; border-block-start: 0.0625rem solid rgb(31 32 51 / 0.45); max-inline-size: 60%; }
.ppp-docrow {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  gap: 0.25rem clamp(0.75rem, 5cqi, 1.5rem);
  padding-block-end: 0.5rem;
  border-block-end: 0.0625rem solid rgb(43 25 217 / 0.3);
}
.ppp-docno { justify-self: end; text-align: end; }
.ppp-number {
  color: #B3121B;
  font: 700 clamp(0.875rem, 4.6cqi, 1.125rem) / 1.2 ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
  letter-spacing: 0.08em;
}
.ppp-id {
  position: relative;
  display: grid;
  grid-template-columns: 37% minmax(0, 1fr);
  align-items: start;
  gap: clamp(0.625rem, 4cqi, 1rem);
}
.ppp-photo {
  display: grid;
  gap: 0.25rem;
  justify-items: center;
  min-inline-size: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pp-blue);
  font: inherit;
}
.ppp-photo.is-key { cursor: pointer; }
.ppp-photo.is-key:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
.ppp-photo-frame {
  display: grid;
  place-items: end center;
  inline-size: 100%;
  aspect-ratio: 35 / 45;
  overflow: hidden;
  background: #E7E6EF;
  /* Laminate: a faint sheen across the photo. */
  box-shadow: inset 0 0 0 0.0625rem rgb(31 32 51 / 0.25);
}
.ppp-photo-frame img { inline-size: 100%; block-size: 100%; object-fit: cover; filter: saturate(0.85) contrast(1.02); }
.ppp-photo-frame svg { inline-size: 86%; fill: none; stroke: var(--pp-blue); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.5; }
.ppp-photo-frame .eye { fill: var(--pp-blue); stroke: none; }
.ppp-photo-action {
  display: inline-flex;
  align-items: center;
  min-block-size: max(44px, 2.75rem);
  font-size: clamp(0.6875rem, 3.2cqi, 0.8125rem);
  font-weight: 700;
  text-align: center;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
@media (hover: hover) {
  .ppp-photo.is-key:hover .ppp-photo-action { text-decoration-thickness: 0.15em; }
}
.ppp-fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 7.5rem), 1fr));
  gap: clamp(0.375rem, 2.4cqi, 0.625rem) 0.75rem;
  margin: 0;
}
.ppp-fields dd { margin: 0; }
.ppp-name { grid-column: 1 / -1; }
.ppp-name-value {
  margin: 0.0625rem 0 0;
  color: var(--pp-ink);
  font: 800 clamp(1rem, 7cqi, 1.75rem) / 1.12 var(--font-readout);
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.ppp-name-value.long { font-size: clamp(0.875rem, 4.6cqi, 1.125rem); }
.has-ghost .ppp-fields { padding-inline-end: 12%; }
.ppp-ghost {
  position: absolute;
  inset-block-end: 0;
  inset-inline-end: 0;
  inline-size: 11%;
  aspect-ratio: 35 / 45;
  object-fit: cover;
  filter: grayscale(1) contrast(0.8);
  opacity: 0.25;
  mix-blend-mode: multiply;
}
.ppp-mrz {
  display: grid;
  gap: 0.15em;
  /* Edge to edge: out through the page's 6% side padding (6% of the page = 6.38cqi of its content box). */
  margin: auto -6.38cqi 0.75em;
  padding: 0.6em 6.38cqi;
  overflow: hidden;
  background: rgb(255 255 255 / 0.55);
  color: #1B1C2C;
  /* 44 characters always fit the page width. */
  font: 500 2.9cqi / 1.3 'OCR B', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
  letter-spacing: 0.12em;
  white-space: pre;
  overflow-wrap: normal;
}

/* ── Visa page ── */
.ppp-field { position: relative; flex: 1; min-block-size: 0; }
.ppp-slot { position: absolute; display: block; transform-origin: 50% 50%; }
.ppp-slot.is-pressing { z-index: 3; }
a.ppp-slot { border-radius: 0.5rem; }
a.ppp-slot:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 4px; }
.ppp-new {
  position: absolute;
  inset-block-start: -0.375rem;
  inset-inline-start: 0.5rem;
  padding: 0.0625rem 0.375rem;
  border-radius: 0.1875rem;
  background: var(--color-red-cta);
  box-shadow: 0 0.0625rem 0.1875rem rgb(120 8 14 / 0.3);
  color: #fff;
  font: 700 0.625rem / 1.4 var(--font-readout);
  letter-spacing: 0.12em;
  rotate: calc(-1 * var(--slot-r, 0deg));
  text-transform: uppercase;
}
.ppp-empty {
  position: absolute;
  inset: 34% 8% auto;
  margin: 0;
  color: #5B5D78;
  font-size: clamp(0.75rem, 3.6cqi, 0.9375rem);
  text-align: center;
}
.ppp-empty a {
  display: inline-flex;
  align-items: center;
  min-block-size: max(44px, 2.75rem);
  color: var(--pp-blue);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

/* ── Endorsements ── */
.ppp-endorse { display: grid; gap: clamp(0.375rem, 2.6cqi, 0.75rem); margin: 0; padding: 0; list-style: none; }
.ppp-endorse li {
  position: relative;
  display: grid;
  grid-template-columns: 2.25em minmax(0, 1fr);
  gap: 0.375rem;
  min-block-size: clamp(2.75rem, 17cqi, 4.25rem);
  padding-inline-end: 24%;
  padding-block-end: clamp(0.375rem, 2.6cqi, 0.75rem);
  border-block-end: 0.0625rem dotted rgb(31 32 51 / 0.3);
  font-size: clamp(0.6875rem, 3.3cqi, 0.875rem);
  line-height: 1.35;
}
.ppp-endorse-no { color: var(--pp-blue); font: 400 1.05em / 1.3 var(--font-panel); white-space: nowrap; }
.ppp-endorse-text { display: grid; gap: 0.125rem; }
.ppp-endorse-text span { color: #5B5D78; }
.ppp-endorse li:not(.earned, .ppp-special) strong { color: #4A4C66; }
.ppp-special { border-block-end: 0 !important; padding-inline-end: 0 !important; }
.ppp-sticker {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 0;
  inline-size: 24%;
  aspect-ratio: 1;
  translate: 0 -55%;
  border-radius: 50%;
  background: #fff;
  /* A die-cut sticker: white border, lying flat with a soft contact shadow. */
  box-shadow: 0 0.0625rem 0.125rem rgb(31 32 51 / 0.25), 0 0.25rem 0.5rem -0.25rem rgb(31 32 51 / 0.3);
}
.ppp-sticker .mwm-swag { inline-size: 100%; block-size: 100%; }
.ppp-withheld { position: absolute; inset: 38% 10% auto; rotate: -8deg; }

/* ── Observations ── */
.ppp-notes {
  display: grid;
  gap: 0.625em;
  margin: 0;
  padding-inline-start: 1.25em;
  color: #2C2E45;
  font-size: clamp(0.6875rem, 3.3cqi, 0.875rem);
  line-height: 1.45;
}
.ppp-notes li::marker { color: var(--pp-blue); font-weight: 700; }
.ppp-issuer {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-block-start: auto;
}
.ppp-seal {
  inline-size: clamp(3rem, 20cqi, 4.5rem);
  flex: none;
  fill: none;
  stroke: rgb(255 255 255 / 0.9);
  stroke-width: 1.6;
  /* Blind emboss: no ink, only light on the raised edge and shade under it. */
  filter: drop-shadow(-0.04rem -0.04rem 0 rgb(255 255 255 / 0.9)) drop-shadow(0.06rem 0.06rem 0.02rem rgb(60 50 30 / 0.28));
}
.ppp-seal path { fill: rgb(255 255 255 / 0.5); stroke: none; }
.ppp-sign { display: grid; gap: 0.125rem; min-inline-size: 0; }
.ppp-sign svg { inline-size: clamp(4.5rem, 30cqi, 7rem); fill: none; stroke: #26306B; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.ppp-sign span { padding-block-start: 0.25rem; border-block-start: 0.0625rem solid rgb(31 32 51 / 0.4); color: #5B5D78; font-size: clamp(0.625rem, 2.8cqi, 0.75rem); letter-spacing: 0.04em; }
</style>
