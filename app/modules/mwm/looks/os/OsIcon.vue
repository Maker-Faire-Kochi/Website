<script setup lang="ts">
import { ICONS, type IconName } from './icons'

const props = defineProps<{ name: IconName }>()
const el = ref<HTMLCanvasElement>()
async function draw() {
  await document.fonts.load('20px "Jersey 10"').catch(() => {})
  const c = el.value
  if (!c) return
  const s = ICONS[props.name]()
  c.width = s.width; c.height = s.height
  c.style.setProperty('--w', String(s.width)); c.style.setProperty('--h', String(s.height))
  c.getContext('2d')!.drawImage(s, 0, 0)
}
onMounted(draw)
watch(() => props.name, draw)
</script>

<template><canvas ref="el" class="px-art os-icon" width="1" height="1" style="--k: 1" aria-hidden="true" /></template>
