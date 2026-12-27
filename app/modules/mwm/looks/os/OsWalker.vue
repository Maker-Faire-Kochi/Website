<script setup lang="ts">
/** Makey walking along a title bar, one cell at a time: over, a wave, and back. Paused, he stands and waves. */
import PxMakey from '../../px/PxMakey.vue'
import type { Dir, Motion } from '../../px/kit'

const props = withDefaults(defineProps<{ from?: number, to?: number }>(), { from: 0, to: 1 })
const el = ref<HTMLElement>(), x = ref(0), motion = ref<Motion>('Wave'), dir = ref<Dir>('Front-right')
const { state } = useMotion()
let timer: ReturnType<typeof setInterval> | undefined, seen = false, way = 1, wait = 0
const span = () => { const u = parseFloat(getComputedStyle(el.value!).getPropertyValue('--u')) || 4; return Math.floor(el.value!.clientWidth / u) - 87 }
function step() {
  const a = Math.round(span() * props.from), b = Math.max(a, Math.round(span() * props.to))
  if (wait > 0) { if (--wait === 0) { motion.value = 'Walk'; dir.value = way > 0 ? 'Right' : 'Left' } return }
  x.value = Math.max(a, Math.min(b, x.value + way))
  if (x.value === (way > 0 ? b : a)) { dir.value = way > 0 ? 'Front-left' : 'Front-right'; way = -way; motion.value = 'Wave'; wait = 48 }
}
function run() { clearInterval(timer); if (seen && state.value === 'running') timer = setInterval(step, 80) }
onMounted(() => {
  x.value = Math.round(span() * props.from); wait = 24
  const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() })
  io.observe(el.value!)
  onUnmounted(() => { io.disconnect(); clearInterval(timer) })
})
watch(state, () => { if (state.value !== 'running') { motion.value = 'Wave'; dir.value = 'Front-right'; wait = 12 } run() })
</script>

<template><div ref="el" class="os-walk"><PxMakey :motion="motion" :dir="dir" :still="2" :style="{ transform: `translateX(calc(${x} * var(--u)))` }" /></div></template>
