<script setup lang="ts">
const props = defineProps<{ value: number, motionKey: string }>()
const { state: motion, view } = useMotion()
const seen = useState('admin-motion-counts', () => new Set<string>())
const key = `${useRoute().path}:${props.motionKey}`
const displayed = ref<number>()
let frame = 0

function settle() {
  cancelAnimationFrame(frame)
  displayed.value = undefined
}

onMounted(() => {
  const target = props.value
  if (seen.value.has(key)) return
  seen.value.add(key)
  if (!target || motion.value !== 'running') return
  displayed.value = 0
  const start = performance.now()
  function tick(now: number) {
    const progress = Math.min((now - start) / 460, 1)
    if (progress === 1) {
      settle()
      return
    }
    displayed.value = Math.round(target * (1 - (1 - progress) ** 3))
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
})
watch(() => props.value, settle)
watch(motion, value => { if (value !== 'running') settle() }, { flush: 'sync' })
onBeforeUnmount(settle)
</script>

<template>
  <span class="admin-number">
    <span class="visually-hidden">{{ value }}</span>
    <span class="number-width" aria-hidden="true">{{ value }}</span>
    <span aria-hidden="true">{{ view === 'running' ? displayed ?? value : value }}</span>
  </span>
</template>

<style scoped>
.admin-number { display: inline-grid; font-variant-numeric: tabular-nums; }
.admin-number > span { grid-area: 1 / 1; }
.number-width { visibility: hidden; }
</style>
