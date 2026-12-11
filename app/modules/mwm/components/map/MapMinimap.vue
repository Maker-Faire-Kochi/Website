<script setup lang="ts">
/**
 * The overview inset: all of Kerala in outline with the camera's view as a rectangle. The parent
 * writes the rectangle straight to the DOM each frame (`setView`), so this never re-renders while
 * the map moves. A click jumps the camera there.
 */
import { DISTRICT_SHAPES, COASTLINE } from '~~/shared/mwm/districtShapes'
import type { Box } from '~/modules/mwm/composables/useMapCamera'

const props = defineProps<{ world: Box }>()
const emit = defineEmits<{ jump: [x: number, y: number] }>()

const svg = ref<SVGSVGElement | null>(null)
const rect = ref<SVGRectElement | null>(null)
const vb = computed(() => `${props.world.x0 - 6} ${props.world.y0 - 6} ${props.world.x1 - props.world.x0 + 12} ${props.world.y1 - props.world.y0 + 12}`)

function setView(b: Box) {
  const r = rect.value
  if (!r) return
  const w = props.world
  const x0 = Math.max(w.x0 - 6, b.x0)
  const y0 = Math.max(w.y0 - 6, b.y0)
  const x1 = Math.min(w.x1 + 6, b.x1)
  const y1 = Math.min(w.y1 + 6, b.y1)
  r.setAttribute('x', x0.toFixed(1))
  r.setAttribute('y', y0.toFixed(1))
  r.setAttribute('width', Math.max(2, x1 - x0).toFixed(1))
  r.setAttribute('height', Math.max(2, y1 - y0).toFixed(1))
}

function onClick(e: MouseEvent) {
  const el = svg.value
  if (!el) return
  const m = el.getScreenCTM()
  if (!m) return
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
  emit('jump', p.x, p.y)
}
defineExpose({ setView })
</script>

<template>
  <!-- Pointer shortcut only (keyboard users have the arrow keys), so it stays out of the a11y tree. -->
  <div class="minimap" data-map-ui aria-hidden="true" title="Overview: click to move the map there">
    <svg ref="svg" :viewBox="vb" @click="onClick">
      <g>
        <polygon v-for="s in DISTRICT_SHAPES" :key="s.name" :points="s.points" class="mm-district" />
        <path :d="COASTLINE" class="mm-coast" />
        <rect ref="rect" class="mm-view" :x="world.x0" :y="world.y0" :width="world.x1 - world.x0" :height="world.y1 - world.y0" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.minimap {
  width: 4.75rem;
  padding: 0.25rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  box-shadow: 0.25rem 0.25rem 0 var(--pn-ink);
}
.minimap svg { display: block; width: 100%; height: auto; aspect-ratio: 290 / 592; cursor: pointer; }
.mm-district { fill: color-mix(in srgb, var(--field-yellow) 55%, var(--pn-enamel)); stroke: var(--pn-ink); stroke-width: 0.6; vector-effect: non-scaling-stroke; }
.mm-coast { fill: none; stroke: var(--field-blue); stroke-width: 1.4; vector-effect: non-scaling-stroke; }
.mm-view { fill: rgba(43, 25, 217, 0.14); stroke: var(--field-blue); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
</style>
