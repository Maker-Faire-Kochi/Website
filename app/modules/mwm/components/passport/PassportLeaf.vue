<script setup lang="ts">
/**
 * One turning leaf of the passport: the cover opening, or a page turning over.
 *
 * The leaf is two hinged halves. The inner half turns on the spine; the outer half hangs off it
 * and lags behind while the leaf lifts, then whips through and settles: that lag is the bend a
 * paper page makes. The cover is board, so it stays flat (no lag). Each half carries its own
 * share of the front page and of the page printed on the back, so the bent leaf still shows one
 * continuous page on each side.
 *
 * Geometry: the leaf box is one page (pageW x pageH) with its left edge on the spine. Turning to
 * -180deg lays it on the left page's place, back face up. `reverse` plays it from there back.
 */
import PassportCover from './PassportCover.vue'
import PassportPage from './PassportPage.vue'
import type { PageName } from './context'

const props = withDefaults(defineProps<{
  front: PageName | 'cover'
  back: PageName | 'board'
  kind: 'open' | 'turn'
  reverse?: boolean
}>(), { reverse: false })
const emit = defineEmits<{ done: [] }>()
</script>

<template>
  <div class="ppl" :class="[`ppl--${kind}`, { 'is-reverse': reverse }]" aria-hidden="true">
    <div class="ppl-seg ppl-inner" @animationend.self="emit('done')">
      <div class="ppl-face ppl-front">
        <div class="ppl-content">
          <PassportCover v-if="front === 'cover'" />
          <PassportPage v-else :page="front" clone />
        </div>
        <span class="ppl-shade" />
      </div>
      <div class="ppl-face ppl-back">
        <div class="ppl-content ppl-shift">
          <span v-if="back === 'board'" class="ppl-board" />
          <PassportPage v-else :page="back" clone />
        </div>
        <span class="ppl-shade" />
      </div>
      <div class="ppl-seg ppl-outer">
        <div class="ppl-face ppl-front">
          <div class="ppl-content ppl-shift">
            <PassportCover v-if="front === 'cover'" />
            <PassportPage v-else :page="front" clone />
          </div>
          <span class="ppl-shade" />
        </div>
        <div class="ppl-face ppl-back">
          <div class="ppl-content">
            <span v-if="back === 'board'" class="ppl-board" />
            <PassportPage v-else :page="back" clone />
          </div>
          <span class="ppl-shade" />
        </div>
      </div>
    </div>
  </div>
</template>

<style>
/* Unscoped (motion gating on html[data-motion]); prefixed .ppl. Sizes: --pw/--ph from the book. */
.ppl {
  position: absolute;
  z-index: 5;
  inline-size: var(--pw);
  block-size: var(--ph);
  perspective: calc(var(--pw) * 3.2);
  perspective-origin: 0% 50%;
  pointer-events: none;
}
.ppl-seg {
  position: absolute;
  inset-block: 0;
  inline-size: calc(var(--pw) / 2);
  transform-origin: 0% 50%;
  transform-style: preserve-3d;
}
.ppl-inner { inset-inline-start: 0; }
.ppl-outer { inset-inline-start: 100%; }
.ppl-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  backface-visibility: hidden;
}
.ppl-back { transform: rotateY(180deg); }
/* The two halves overlap by a pixel, so no hairline seam opens between them. */
.ppl-outer > .ppl-face { inset-inline-start: -1px; }
.ppl-outer > .ppl-face > .ppl-content { margin-inline-start: 1px; }
.ppl-content {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  inline-size: var(--pw);
  block-size: var(--ph);
}
.ppl-shift { inset-inline-start: calc(var(--pw) / -2); }
.ppl-content > .ppp { block-size: 100%; aspect-ratio: auto; }
.ppl-board {
  position: absolute;
  inset: 0;
  background: linear-gradient(to left, #120A6E, #1E1297 1.25rem, #2414C2);
}
.ppl-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, rgb(16 12 40 / 0.55), rgb(16 12 40 / 0.3));
  opacity: 0;
}
.ppl-back .ppl-shade { background: linear-gradient(to left, rgb(16 12 40 / 0.55), rgb(16 12 40 / 0.3)); }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .ppl--turn .ppl-inner { animation: ppl-turn 780ms linear both; }
  html[data-motion='running'] .ppl--turn .ppl-outer { animation: ppl-curl 780ms linear both; }
  html[data-motion='running'] .ppl--turn .ppl-front .ppl-shade { animation: ppl-shade-front 780ms linear both; }
  html[data-motion='running'] .ppl--turn .ppl-back .ppl-shade { animation: ppl-shade-back 780ms linear both; }
  html[data-motion='running'] .ppl--open .ppl-inner { animation: ppl-open 1150ms linear both; }
  html[data-motion='running'] .ppl--open .ppl-front .ppl-shade { animation: ppl-shade-front 1150ms linear both; }
  html[data-motion='running'] .ppl--open .ppl-back .ppl-shade { animation: ppl-shade-back 1150ms linear both; }
  html[data-motion='running'] .ppl.is-reverse :is(.ppl-inner, .ppl-outer, .ppl-shade) { animation-direction: reverse; }
}

/*
 * A page turned by a finger at its outer edge: it peels up slowly, travels fast through the
 * upright, and lands a touch past flat before settling. The outer half lags on the way up
 * (the page bends back) and whips past on the way down.
 */
@keyframes ppl-turn {
  0% { transform: rotateY(0deg); animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1); }
  16% { transform: rotateY(-14deg); animation-timing-function: cubic-bezier(0.3, 0.1, 0.5, 1); }
  64% { transform: rotateY(-152deg); animation-timing-function: cubic-bezier(0.3, 0, 0.6, 1); }
  86% { transform: rotateY(-181.5deg); animation-timing-function: ease-in-out; }
  100% { transform: rotateY(-180deg); }
}
@keyframes ppl-curl {
  0% { transform: rotateY(0deg); animation-timing-function: ease-out; }
  16% { transform: rotateY(24deg); }
  42% { transform: rotateY(32deg); animation-timing-function: ease-in-out; }
  66% { transform: rotateY(10deg); }
  82% { transform: rotateY(-9deg); animation-timing-function: ease-in-out; }
  93% { transform: rotateY(2deg); }
  100% { transform: rotateY(0deg); }
}
/*
 * The cover is stiff board on a hinge: the thumb lifts its edge first, the hand swings it over,
 * and it lands flat on the table with a small knock back.
 */
@keyframes ppl-open {
  0% { transform: rotateY(0deg); animation-timing-function: cubic-bezier(0.35, 0, 0.5, 1); }
  20% { transform: rotateY(-11deg); animation-timing-function: cubic-bezier(0.45, 0.05, 0.55, 0.95); }
  72% { transform: rotateY(-166deg); animation-timing-function: cubic-bezier(0.2, 0.4, 0.4, 1); }
  87% { transform: rotateY(-181.2deg); animation-timing-function: ease-in-out; }
  100% { transform: rotateY(-180deg); }
}
/* The front darkens as it turns away from the light; the back brightens as it comes to rest. */
@keyframes ppl-shade-front {
  0% { opacity: 0; }
  50% { opacity: 1; }
  100% { opacity: 1; }
}
@keyframes ppl-shade-back {
  0%, 50% { opacity: 1; }
  100% { opacity: 0; }
}
</style>
