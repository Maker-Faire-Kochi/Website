<script setup lang="ts">
/**
 * A world behind the words: a canvas of one pixel per cell, enlarged by the page's cell size (--u). It redraws 12.5 times a
 * second while it is on screen, stands still when the visitor pauses or asks for less motion, and is decoration: the words
 * are HTML on top of it. It fills its parent (which needs `position: relative`) from the bottom left.
 */
import { loadKit } from './kit'
import { Grid } from './grid'
import type { Scene } from './types'

const props = defineProps<{ scene: Scene }>()
const el = ref<HTMLCanvasElement>()
const { state } = useMotion()
let grid: Grid | null = null, u = 4, ready = false, seen = false, raf = 0, last = -1, t0 = 0
const pointer = { x: -1, y: -1, down: false }

function size() {
  const c = el.value, box = c?.parentElement
  if (!c || !box) return
  u = parseFloat(getComputedStyle(c).getPropertyValue('--u')) || 4
  const w = Math.ceil(box.clientWidth / u), h = Math.ceil(box.clientHeight / u)
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; grid = new Grid(c) }
  c.style.width = w * u + 'px'; c.style.height = h * u + 'px'
  paint(true)
}
function paint(force = false) {
  if (!grid || !ready || (!seen && !force)) return
  const still = state.value !== 'running'
  const t = still ? props.scene.still ?? 1.6 : (performance.now() - t0) / 1000
  const n = Math.floor(t * 12.5)
  if (!force && n === last) return
  last = n
  const r = el.value!.parentElement!.getBoundingClientRect()
  grid.g.imageSmoothingEnabled = false
  props.scene.draw({ g: grid, w: grid.w, h: grid.h, t: n / 12.5, n, still, u, through: Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))), pointer })
}
const tick = () => { raf = requestAnimationFrame(tick); paint() }
const run = () => { cancelAnimationFrame(raf); if (seen && ready && state.value === 'running') tick(); else paint(true) }
const move = (e: PointerEvent) => { const r = el.value!.getBoundingClientRect(); pointer.x = Math.floor((e.clientX - r.left) / u); pointer.y = Math.floor((e.clientY - r.top) / u) }

onMounted(async () => {
  const ro = new ResizeObserver(size)
  ro.observe(el.value!.parentElement!)
  const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() }, { rootMargin: '10% 0px' })
  io.observe(el.value!)
  addEventListener('pointermove', move, { passive: true })
  onUnmounted(() => { ro.disconnect(); io.disconnect(); removeEventListener('pointermove', move); cancelAnimationFrame(raf) })
  await Promise.all([loadKit(), document.fonts.load('20px "Jersey 10"').catch(() => {}), props.scene.load?.()])
  ready = true; t0 = performance.now()
  size(); run()
})
watch(state, run)
defineExpose({ redraw: () => paint(true) })
</script>

<template>
  <canvas ref="el" class="px-stage" aria-hidden="true" />
</template>
