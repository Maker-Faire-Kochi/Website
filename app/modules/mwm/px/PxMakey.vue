<script setup lang="ts">
/** Makey as an element: one motion of the kit, turned three-quarter (never straight on). `k` cells-to-cells enlargement. */
import { type Dir, FH, FW, loadKit, marks, type Motion, motion } from './kit'

const props = withDefaults(defineProps<{ motion: Motion, dir?: Dir, k?: number, still?: number, dark?: boolean, label?: string, loop?: [number, number] }>(), { dir: 'Front-right', k: 1 })
const el = ref<HTMLCanvasElement>()
const { state } = useMotion()
let frames: HTMLCanvasElement[] = [], timer: ReturnType<typeof setInterval> | undefined, n = 0, seen = false
function draw() {
  const g = el.value?.getContext('2d')
  if (!g || !frames.length) return
  const [a, b] = props.loop ?? [0, frames.length - 1]
  const i = state.value === 'running' ? (n <= b ? n : a + ((n - a) % (b - a + 1))) : props.still ?? Math.min(b, 8)
  g.clearRect(0, 0, FW, FH); g.drawImage(frames[i % frames.length]!, 0, 0)
}
function run() { clearInterval(timer); draw(); if (seen && state.value === 'running') timer = setInterval(() => { n++; draw() }, 80) }
async function load() {
  const f = await motion(props.motion, props.dir)
  frames = props.dark ? f.map(c => marks(c)) : f
  n = 0; run()
}
onMounted(() => {
  const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() })
  io.observe(el.value!)
  onUnmounted(() => { io.disconnect(); clearInterval(timer) })
  void loadKit().then(load)
})
watch(() => [props.motion, props.dir, props.dark], load)
watch(state, run)
</script>

<template>
  <canvas ref="el" class="px-makey" :width="FW" :height="FH" :style="{ '--k': k }" :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="label ? undefined : 'true'" />
</template>
