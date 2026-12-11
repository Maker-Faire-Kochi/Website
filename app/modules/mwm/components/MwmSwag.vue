<script setup lang="ts">
/**
 * A flat drawing of one piece of Make with Makey swag, in the site's hard-shadow card style:
 * ink outline, campaign fills, a solid ink offset behind. Decorative: the label beside it says what it is.
 */
import type { SwagKind } from '~~/shared/mwm/schedule'

defineProps<{ kind: SwagKind }>()

// A die-cut sticker outline with one corner peeled.
const STICKER = 'M14 22 Q14 14 22 14 H70 Q78 14 78 22 V62 Q78 70 70 70 H40 L14 44 Z'
// Gear for the button badge: 8 teeth around (60, 60).
const GEAR = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2
  const p = (r: number, d: number) => `${(60 + r * Math.cos(a + d)).toFixed(1)} ${(60 + r * Math.sin(a + d)).toFixed(1)}`
  return `${i ? 'L' : 'M'}${p(14, -0.2)} L${p(19, -0.13)} L${p(19, 0.13)} L${p(14, 0.2)}`
}).join(' ') + ' Z'
// Castellated pads down both long edges of the Pico.
const PICO_PADS = Array.from({ length: 9 }, (_, i) => 30 + i * 8)
</script>

<template>
  <svg class="mwm-swag" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <!-- Sticker: yellow die-cut, peeled corner, Makey's M. -->
    <g v-if="kind === 'sticker'" transform="translate(16 18) rotate(-6 46 42)">
      <path :d="STICKER" class="shadow" transform="translate(4 4)" />
      <path :d="STICKER" class="yellow" />
      <path d="M14 44 L40 70 L40 50 Q40 44 34 44 Z" class="white" />
      <circle cx="52" cy="38" r="15" class="red" />
      <text x="52" y="44" class="mark" text-anchor="middle">M</text>
    </g>

    <!-- Pin-back button badge: domed face, rolled rim, the pin peeking out behind. -->
    <g v-else-if="kind === 'button'">
      <path d="M22 86 L98 34" class="pin" />
      <circle cx="64" cy="64" r="40" class="shadow" />
      <circle cx="60" cy="60" r="40" class="blue" />
      <circle cx="60" cy="60" r="31" class="yellow" />
      <path :d="GEAR" class="red" />
      <circle cx="60" cy="60" r="6" class="yellow" />
      <path d="M33 44 A31 31 0 0 1 52 30" class="shine" />
    </g>

    <!-- PCB badge: board, traces, pads and mounting holes. -->
    <g v-else-if="kind === 'pcb'">
      <rect x="20" y="26" width="84" height="74" rx="6" class="shadow" />
      <rect x="16" y="22" width="84" height="74" rx="6" class="blue" />
      <path d="M30 40 H54 L64 50 H86 M30 78 H48 L58 68 H86 M44 40 V58 H52" class="trace" />
      <rect x="52" y="52" width="22" height="18" rx="2" class="ink" />
      <circle cx="30" cy="40" r="4" class="pad" />
      <circle cx="86" cy="50" r="4" class="pad" />
      <circle cx="30" cy="78" r="4" class="pad" />
      <circle cx="86" cy="68" r="4" class="pad" />
      <circle cx="25" cy="31" r="3" class="hole" />
      <circle cx="91" cy="31" r="3" class="hole" />
      <circle cx="25" cy="87" r="3" class="hole" />
      <circle cx="91" cy="87" r="3" class="hole" />
    </g>

    <!-- Raspberry Pi Pico: a long board, USB port at the top, chip, castellated pads. -->
    <g v-else-if="kind === 'pico'" transform="rotate(-12 60 60)">
      <rect x="40" y="18" width="44" height="90" rx="3" class="shadow" />
      <rect x="36" y="14" width="44" height="90" rx="3" class="green" />
      <rect x="49" y="8" width="18" height="12" rx="2" class="metal" />
      <rect x="47" y="50" width="22" height="22" rx="1.5" class="ink" />
      <rect x="52" y="30" width="12" height="8" rx="1" class="white" />
      <circle v-for="y in PICO_PADS" :key="`l${y}`" cx="40" :cy="y" r="2.2" class="pad" />
      <circle v-for="y in PICO_PADS" :key="`r${y}`" cx="76" :cy="y" r="2.2" class="pad" />
    </g>

    <!-- Finisher T-shirt. -->
    <g v-else>
      <path d="M44 22 L28 28 L10 46 L24 60 L34 52 V104 H92 V52 L102 60 L116 46 L98 28 L82 22 Q72 32 63 32 Q54 32 44 22 Z"
        class="shadow" transform="translate(4 4)" />
      <path d="M44 22 L28 28 L10 46 L24 60 L34 52 V104 H92 V52 L102 60 L116 46 L98 28 L82 22 Q72 32 63 32 Q54 32 44 22 Z" class="red" />
      <circle cx="63" cy="64" r="15" class="yellow" />
      <text x="63" y="70" class="mark mark-blue" text-anchor="middle">M</text>
    </g>
  </svg>
</template>

<style scoped>
.mwm-swag { display: block; width: 100%; height: auto; overflow: visible; }
.mwm-swag :is(path, circle, rect) { stroke: var(--pn-ink); stroke-width: 2.5; stroke-linejoin: round; }
.shadow { fill: var(--pn-ink); }
.yellow { fill: var(--field-yellow); }
.blue { fill: var(--field-blue); }
.red { fill: var(--color-red-cta); }
.white { fill: var(--color-white); }
.ink { fill: var(--pn-ink); }
/* The Pico is green in life; a muted board green keeps it recognisable beside the campaign colours. */
.green { fill: #2E8B57; }
.metal { fill: #C9CED3; }
.mwm-swag .trace { fill: none; stroke: var(--field-yellow); stroke-width: 3; stroke-linecap: round; }
.mwm-swag .pin { fill: none; stroke: #8A9096; stroke-width: 3.5; stroke-linecap: round; }
.mwm-swag .shine { fill: none; stroke: var(--color-white); stroke-width: 3.5; stroke-linecap: round; opacity: 0.8; }
.pad { fill: var(--field-yellow); }
.hole { fill: var(--pn-enamel); }
.mark { font-family: var(--font-panel); font-size: 18px; fill: var(--color-white); }
.mark-blue { fill: var(--field-blue); }
</style>
