<script setup lang="ts">
/**
 * One rubber-stamp impression on a passport page. Each challenge week is a different kind of real
 * stamp (entry box, round seal with text on the ring, capsule, notched ticket, scalloped postal
 * seal), and review states get the small office stamps (RECEIVED, ACTION REQUIRED, NOT ACCEPTED).
 *
 * Ink is drawn, not faked with blotches: fine paper-fibre gaps, slightly wobbly edges, and one side
 * printed lighter because the hand pressed unevenly (seeded per stamp, so SSR and client agree).
 * Some impressions carry a faint double strike. Decorative: the page lists the same facts as text.
 *
 * `pressing` plays the press seen from above: the stamp's wooden mount comes down out of the hand,
 * holds while the ink transfers, and lifts away to reveal the mark (timing: PRESS_MS in MakerPassportBook.vue).
 */
import type { WeekId } from '~~/shared/mwm/schedule'
import { seed } from './punch'

const props = withDefaults(defineProps<{
  week: WeekId
  /** "21 DEC 26" */
  date?: string
  kind?: 'stamp' | 'pending_review' | 'requires_action' | 'rejected' | 'withheld'
  /** Seeds the angle-independent ink look (pressure side, double strike, grain). */
  seedId: string
  pressing?: boolean
}>(), { date: '', kind: 'stamp', pressing: false })
const emit = defineEmits<{ done: [] }>()

const uid = useId()
const ids = { ink: `ppm-ink-${uid}`, press: `ppm-press-${uid}`, grad: `ppm-grad-${uid}`, art: `ppm-art-${uid}` }

/** Real stamp-pad inks: blue-black, red, green, violet, teal. Office marks are grey-violet or black. */
const INK: Record<WeekId, string> = { 0: '#26306B', 1: '#B0161E', 2: '#1D6644', 3: '#57288A', 4: '#145B78' }
const ink = computed(() => props.kind === 'stamp' ? INK[props.week] : props.kind === 'pending_review' ? '#55577E' : '#1E1E1E')

const look = computed(() => {
  const a = seed(props.seedId), b = seed(`${props.seedId}:d`), c = seed(`${props.seedId}:g`)
  return {
    pressAngle: Math.round(a * 360),
    light: (0.42 + b * 0.18).toFixed(2), // how faint the light side prints
    double: b > 0.66, // one in three gets a ghost of a second strike
    grain: Math.round(c * 90) + 1,
  }
})

// Shapes and their viewBoxes. Round stamps get a round mount.
const VIEW: Record<string, [number, number]> = { w0: [240, 150], w1: [200, 200], w2: [250, 130], w3: [230, 160], w4: [200, 200], office: [210, 74] }
const shape = computed(() => props.kind === 'stamp' ? `w${props.week}` : 'office')
const box = computed(() => VIEW[shape.value]!)
const round = computed(() => shape.value === 'w1' || shape.value === 'w4')

// W4's scalloped edge: 30 bumps.
const SCALLOP = (() => {
  const n = 30, out: string[] = []
  for (let i = 0; i <= n * 2; i++) {
    const t = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 90 : 96
    out.push(`${(100 + r * Math.cos(t)).toFixed(1)} ${(100 + r * Math.sin(t)).toFixed(1)}`)
  }
  return `M${out.join('L')}Z`
})()
// W3's ticket: a rectangle with quarter-round notches at the corners.
const TICKET = (inset: number, r: number) => {
  const x0 = inset, y0 = inset, x1 = 230 - inset, y1 = 160 - inset
  return `M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 0 ${x1} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 0 ${x1 - r} ${y1}H${x0 + r}A${r} ${r} 0 0 0 ${x0} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 0 ${x0 + r} ${y0}Z`
}

const office = computed(() => ({
  pending_review: ['RECEIVED', `W${props.week} · IN REVIEW`],
  requires_action: ['ACTION REQUIRED', `W${props.week} · SEE YOUR ENTRY`],
  rejected: ['NOT ACCEPTED', `WEEK ${props.week}`],
  withheld: ['REWARDS WITHHELD', 'SEE THE ORGANIZERS'],
  stamp: ['', ''],
})[props.kind])
</script>

<template>
  <span class="ppm" :class="[`ppm--${shape}`, { 'is-pressing': pressing, 'is-office': kind !== 'stamp' }]" :style="{ color: ink }" aria-hidden="true">
    <svg class="ppm-mark" :viewBox="`0 0 ${box[0]} ${box[1]}`" focusable="false" @animationend.self="emit('done')">
      <defs>
        <!-- Paper fibre: tiny gaps where the rubber missed; edges wander a fraction of a millimetre. -->
        <filter :id="ids.ink" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" :seed="look.grain" result="fibre" />
          <feColorMatrix in="fibre" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.95" result="gaps" />
          <feComposite in="SourceGraphic" in2="gaps" operator="in" result="inked" />
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" :seed="look.grain + 7" result="wander" />
          <feDisplacementMap in="inked" in2="wander" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <!-- Uneven pressure: one side of the die bit harder. -->
        <linearGradient :id="ids.grad" :gradientTransform="`rotate(${look.pressAngle} 0.5 0.5)`">
          <stop offset="0" stop-color="#fff" :stop-opacity="look.light" />
          <stop offset="0.65" stop-color="#fff" stop-opacity="1" />
        </linearGradient>
        <mask :id="ids.press" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" :fill="`url(#${ids.grad})`" />
        </mask>
      </defs>

      <g :mask="`url(#${ids.press})`">
        <g :filter="`url(#${ids.ink})`" fill="currentColor" stroke="currentColor">
          <g :id="ids.art">
            <!-- W0 · entry box: double frame, arrow into a door, the week large. -->
            <template v-if="shape === 'w0'">
              <rect x="4" y="4" width="232" height="142" rx="7" fill="none" stroke-width="5" />
              <rect x="13" y="13" width="214" height="124" rx="3" fill="none" stroke-width="1.6" />
              <text x="120" y="36" class="t-cap" font-size="14" text-anchor="middle" stroke="none">MAKE WITH MAKEY</text>
              <path d="M22 46H218" stroke-width="1.6" />
              <g fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M58 64v38H36V64Z" />
                <path d="M24 83h22m-7-8 8 8-8 8" />
              </g>
              <text x="118" y="102" class="t-num" font-size="46" text-anchor="middle" stroke="none">W0</text>
              <text x="194" y="80" class="t-cap" font-size="11" text-anchor="middle" stroke="none">WARM</text>
              <text x="194" y="95" class="t-cap" font-size="11" text-anchor="middle" stroke="none">UP</text>
              <path d="M22 114H218" stroke-width="1.6" />
              <text x="120" y="131" class="t-cap" font-size="13" text-anchor="middle" stroke="none">HELLO MAKER · {{ date }}</text>
            </template>

            <!-- W1 · round seal: text around the ring, a speech bubble, the date in a band. -->
            <template v-else-if="shape === 'w1'">
              <!-- Ring text: the top arc runs 200deg so the long title fits; the bottom arc stays clear of it. -->
              <path :id="`${ids.art}-top`" d="M36.97 111.11A64 64 0 1 1 163.03 111.11" fill="none" stroke="none" />
              <path :id="`${ids.art}-bot`" d="M35.91 137A74 74 0 0 0 164.09 137" fill="none" stroke="none" />
              <circle cx="100" cy="100" r="94" fill="none" stroke-width="5" />
              <circle cx="100" cy="100" r="85" fill="none" stroke-width="1.6" />
              <circle cx="100" cy="100" r="52" fill="none" stroke-width="1.6" />
              <text class="t-cap t-ring" font-size="11.5" stroke="none"><textPath :href="`#${ids.art}-top`" startOffset="50%" text-anchor="middle">CAPTURE THE CONVERSATION</textPath></text>
              <text class="t-cap t-ring" font-size="11" stroke="none"><textPath :href="`#${ids.art}-bot`" startOffset="50%" text-anchor="middle">★ WEEK 1 ★</textPath></text>
              <path d="M78 66h44a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H96l-12 10v-10h-6a8 8 0 0 1-8-8V74a8 8 0 0 1 8-8Z" fill="none" stroke-width="3.5" stroke-linejoin="round" />
              <path d="M84 80h32M84 88h22" stroke-width="3" stroke-linecap="round" />
              <rect x="56" y="114" width="88" height="22" fill="currentColor" stroke="none" />
              <text x="100" y="130" class="t-date t-knock" font-size="14" text-anchor="middle" stroke="none">{{ date }}</text>
            </template>

            <!-- W2 · capsule: a breath of wind beside the words. -->
            <template v-else-if="shape === 'w2'">
              <rect x="4" y="4" width="242" height="122" rx="61" fill="none" stroke-width="5" />
              <rect x="13" y="13" width="224" height="104" rx="52" fill="none" stroke-width="1.6" stroke-dasharray="5 4" />
              <g fill="none" stroke-width="4" stroke-linecap="round">
                <path d="M34 54h34a10 10 0 1 0-10-10" />
                <path d="M30 68h48a11 11 0 1 1-11 11" />
                <path d="M38 82h16" />
              </g>
              <text x="156" y="50" class="t-cap" font-size="15" text-anchor="middle" stroke="none">BREATHE EASY</text>
              <text x="156" y="86" class="t-num" font-size="32" text-anchor="middle" stroke="none">W2</text>
              <text x="156" y="106" class="t-date" font-size="13" text-anchor="middle" stroke="none">{{ date }}</text>
            </template>

            <!-- W3 · notched ticket: a small desk robot. -->
            <template v-else-if="shape === 'w3'">
              <path :d="TICKET(4, 16)" fill="none" stroke-width="5" />
              <path :d="TICKET(13, 12)" fill="none" stroke-width="1.6" />
              <g fill="none" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
                <rect x="30" y="52" width="44" height="34" rx="6" />
                <path d="M52 52v-10M40 86v12h24V86M30 104h44" />
              </g>
              <circle cx="52" cy="40" r="4" stroke="none" />
              <circle cx="43" cy="68" r="4" stroke="none" />
              <circle cx="61" cy="68" r="4" stroke="none" />
              <text x="150" y="52" class="t-cap" font-size="16" text-anchor="middle" stroke="none">DESK BUDDY</text>
              <text x="150" y="98" class="t-num" font-size="44" text-anchor="middle" stroke="none">W3</text>
              <text x="150" y="122" class="t-date" font-size="13" text-anchor="middle" stroke="none">{{ date }}</text>
              <text x="150" y="139" class="t-cap" font-size="9.5" text-anchor="middle" stroke="none">ACCEPTED</text>
            </template>

            <!-- W4 · scalloped postal seal: a bird, the title around the top. -->
            <template v-else-if="shape === 'w4'">
              <path :id="`${ids.art}-top`" d="M36 100A64 64 0 0 1 164 100" fill="none" stroke="none" />
              <path :d="SCALLOP" fill="none" stroke-width="4" stroke-linejoin="round" />
              <circle cx="100" cy="100" r="80" fill="none" stroke-width="1.6" />
              <text class="t-cap" font-size="12" stroke="none"><textPath :href="`#${ids.art}-top`" startOffset="50%" text-anchor="middle">KNOW YOUR NEIGHBOURS</textPath></text>
              <!-- A songbird on a twig, solid, the way a rubber die cuts it. -->
              <path d="M74 110c0-15 13-25 28-24 7-8 20-8 25 1l11 3-10 5c0 14-11 25-26 25H90l-19 10 7-13c-3-2-4-4-4-7Z" stroke="none" />
              <path d="M89 103q12-8 24 2" fill="none" stroke-width="2.6" stroke-linecap="round" class="t-knock-stroke" />
              <circle cx="121" cy="88" r="2.4" stroke="none" class="t-knock" />
              <path d="M58 132H142M95 120l-2 12M107 120l2 12" fill="none" stroke-width="3.2" stroke-linecap="round" />
              <text x="100" y="152" class="t-date" font-size="13" text-anchor="middle" stroke="none">W4 · {{ date }}</text>
            </template>

            <!-- Office stamps: a plain double-ruled box. -->
            <template v-else>
              <rect x="3" y="3" width="204" height="68" rx="3" fill="none" stroke-width="3.5" />
              <rect x="9" y="9" width="192" height="56" fill="none" stroke-width="1.2" />
              <text x="105" y="38" class="t-cap t-office" font-size="20" text-anchor="middle" stroke="none">{{ office[0] }}</text>
              <text x="105" y="56" class="t-date" font-size="11.5" text-anchor="middle" stroke="none">{{ office[1] }}</text>
            </template>
          </g>
          <use v-if="look.double && kind === 'stamp'" :href="`#${ids.art}`" class="ppm-ghost" transform="translate(2.4 1.6)" />
        </g>
      </g>
    </svg>

    <!-- The press, from above: the wooden mount over the die, its knob, and its shadow on the page. -->
    <template v-if="pressing">
      <span class="ppm-shadow" :class="{ round }" />
      <svg class="ppm-mount" :class="{ round }" :viewBox="`0 0 ${box[0]} ${box[1]}`" focusable="false">
        <defs>
          <radialGradient :id="`${uid}-knob`" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stop-color="#E9C08F" />
            <stop offset="0.55" stop-color="#B9814C" />
            <stop offset="1" stop-color="#7A4D25" />
          </radialGradient>
          <linearGradient :id="`${uid}-wood`" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#D7A773" />
            <stop offset="1" stop-color="#A8723F" />
          </linearGradient>
        </defs>
        <circle v-if="round" :cx="box[0] / 2" :cy="box[1] / 2" :r="box[0] / 2 - 2" :fill="`url(#${uid}-wood)`" stroke="#5E3B1B" stroke-width="2" />
        <rect v-else x="2" y="2" :width="box[0] - 4" :height="box[1] - 4" rx="8" :fill="`url(#${uid}-wood)`" stroke="#5E3B1B" stroke-width="2" />
        <g fill="none" stroke="#8A5A2E" stroke-width="1.4" opacity="0.45">
          <path :d="`M${box[0] * 0.1} ${box[1] * 0.3}q${box[0] * 0.4} ${-box[1] * 0.08} ${box[0] * 0.8} 0`" />
          <path :d="`M${box[0] * 0.12} ${box[1] * 0.72}q${box[0] * 0.38} ${box[1] * 0.07} ${box[0] * 0.76} -0.02`" />
        </g>
        <circle :cx="box[0] / 2" :cy="box[1] / 2" :r="Math.min(box[0], box[1]) * 0.24" fill="#000" opacity="0.18" transform="translate(4 5)" />
        <circle :cx="box[0] / 2" :cy="box[1] / 2" :r="Math.min(box[0], box[1]) * 0.24" :fill="`url(#${uid}-knob)`" stroke="#5E3B1B" stroke-width="1.5" />
      </svg>
    </template>
  </span>
</template>

<style>
/* Unscoped: motion is gated on html[data-motion]. Everything is prefixed .ppm. */
.ppm {
  position: relative;
  display: block;
  pointer-events: none;
}
.ppm-mark {
  display: block;
  inline-size: 100%;
  block-size: auto;
  overflow: visible;
  /* Ink sinks into paper: multiply over the guilloché, never a flat sticker. */
  mix-blend-mode: multiply;
  opacity: 0.9;
}
.ppm.is-office .ppm-mark { opacity: 0.78; }
/* Family and weight only: each text's size is its own font-size attribute (a CSS font shorthand would override it). */
.ppm .t-cap, .ppm .t-date { font-family: var(--font-readout); font-weight: 800; letter-spacing: 0.08em; }
.ppm .t-date { font-weight: 700; letter-spacing: 0.1em; }
.ppm .t-num { font-family: var(--font-readout); font-weight: 900; letter-spacing: -0.01em; }
.ppm .t-ring { letter-spacing: 0.06em; }
.ppm .t-office { letter-spacing: 0.12em; }
.ppm .t-knock { fill: var(--pp-paper, #FBF8F0); }
.ppm .t-knock-stroke { stroke: var(--pp-paper, #FBF8F0); }
.ppm .ppm-ghost { opacity: 0.22; }

/* Press pieces exist only while pressing and are invisible by default. */
.ppm-mount, .ppm-shadow {
  position: absolute;
  inset: -5%;
  inline-size: 110%;
  block-size: auto;
  opacity: 0;
}
.ppm-mount { z-index: 2; overflow: visible; }
.ppm-shadow {
  z-index: 1;
  aspect-ratio: auto;
  block-size: 110%;
  border-radius: 12%;
  background: radial-gradient(closest-side, rgb(40 24 8 / 0.42), rgb(40 24 8 / 0.16) 70%, transparent);
}
.ppm-shadow.round { border-radius: 50%; }

/*
 * The press, 720ms from --ppm-delay (PRESS_MS in MakerPassportBook.vue). Camera is straight above the page,
 * the hand comes in from the lower right:
 *   0-40%   the mount drops in out of the hand: large (near the eye), offset, speeding up
 *   40%     IMPACT (288ms): full contact, the shadow tucks under it
 *   40-56%  holds while the ink transfers, a hair of squash
 *   56-100% lifts and leaves toward the hand, revealing the mark
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .ppm.is-pressing .ppm-mount {
    animation: ppm-mount 720ms linear var(--ppm-delay, 0ms) both;
  }
  html[data-motion='running'] .ppm.is-pressing .ppm-shadow {
    animation: ppm-shadow 720ms linear var(--ppm-delay, 0ms) both;
  }
  html[data-motion='running'] .ppm.is-pressing .ppm-mark {
    animation: ppm-ink 720ms linear var(--ppm-delay, 0ms) backwards;
  }
}
@keyframes ppm-mount {
  0% { opacity: 0; transform: translate(16%, 22%) scale(1.42); animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.5); }
  10% { opacity: 1; }
  40% { opacity: 1; transform: translate(0, 0) scale(1); animation-timing-function: linear; }
  48% { opacity: 1; transform: translate(0, 0) scale(0.985); }
  56% { opacity: 1; transform: translate(0, 0) scale(1); animation-timing-function: cubic-bezier(0.2, 0.6, 0.35, 1); }
  88% { opacity: 1; }
  100% { opacity: 0; transform: translate(20%, 30%) scale(1.38); }
}
@keyframes ppm-shadow {
  0% { opacity: 0; transform: translate(34%, 40%) scale(1.25); animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.5); }
  40%, 56% { opacity: 0.9; transform: translate(2%, 3%) scale(1); animation-timing-function: cubic-bezier(0.2, 0.6, 0.35, 1); }
  100% { opacity: 0; transform: translate(40%, 48%) scale(1.3); }
}
/* Ink lands at the impact; the mount hides it until it lifts. */
@keyframes ppm-ink {
  0%, 39.9% { opacity: 0; }
  40% { opacity: 0.6; }
  56%, 100% { opacity: 0.9; }
}
</style>
