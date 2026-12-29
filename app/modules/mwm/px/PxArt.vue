<script setup lang="ts">
/** One drawing as an element: a kit piece by name, or something from art.ts. `k`: enlargement in cells. */
import { loadKit, type PieceName, piece } from './kit'
import { ART, type ArtName } from './art'

const props = withDefaults(defineProps<{ name: PieceName | ArtName, k?: number, label?: string }>(), { k: 1 })
const el = ref<HTMLCanvasElement>()
async function draw() {
  await Promise.all([loadKit(), document.fonts.load('20px "Jersey 10"').catch(() => {})])
  const make = ART[props.name as ArtName], src = make ? await make() : piece(props.name as PieceName), c = el.value
  if (!c) return
  c.width = src.width; c.height = src.height
  c.style.setProperty('--w', String(src.width)); c.style.setProperty('--h', String(src.height))
  c.getContext('2d')!.drawImage(src, 0, 0)
}
onMounted(draw)
watch(() => props.name, draw)
</script>

<template>
  <canvas ref="el" class="px-art" width="1" height="1" :style="{ '--k': k }" :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="label ? undefined : 'true'" />
</template>
