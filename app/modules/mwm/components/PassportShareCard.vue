<script setup lang="ts">
import { WEEKS, type WeekId } from '~~/shared/mwm/schedule'
import { EVENT } from '~/composables/useCountdown'

const props = defineProps<{
  name: string
  handle: string
  passportNumber: string
  stampedWeeks: WeekId[]
  stickerWeeks: WeekId[]
  milestone: number
}>()
const canvas = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)
const error = ref('')

function paint() {
  if (!canvas.value) return
  const ctx = canvas.value.getContext('2d')
  if (!ctx) {
    error.value = 'The share card is unavailable in this browser.'
    return
  }

  const style = getComputedStyle(canvas.value)
  const token = (name: string) => style.getPropertyValue(name).trim()
  const yellow = token('--field-yellow')
  const blue = token('--field-blue')
  const ink = token('--pn-ink')
  const paper = token('--pn-enamel')
  const white = token('--color-white')
  const panel = token('--font-panel')
  const readout = token('--font-readout')

  ctx.fillStyle = yellow
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.fillStyle = blue
  ctx.fillRect(36, 36, 1008, 222)
  ctx.strokeStyle = ink
  ctx.lineWidth = 8
  ctx.strokeRect(36, 36, 1008, 1008)

  ctx.fillStyle = yellow
  ctx.font = `400 66px ${panel}`
  ctx.fillText('MAKE WITH MAKEY', 80, 145, 920)
  ctx.fillStyle = white
  ctx.font = `700 30px ${readout}`
  ctx.fillText(`MAKER FAIRE KOCHI ${EVENT.rangeStart.iso.slice(0, 4)} · MAKER PASSPORT`, 80, 205, 920)
  ctx.fillStyle = ink
  ctx.font = `400 68px ${panel}`
  ctx.fillText(props.name.toUpperCase(), 80, 365, 920)
  ctx.fillStyle = blue
  ctx.font = `700 36px ${readout}`
  ctx.fillText(`@${props.handle}`, 80, 430, 920)

  ctx.textAlign = 'center'
  for (const { id } of WEEKS) {
    const x = 160 + id * 190
    const stamped = props.stampedWeeks.includes(id)
    ctx.beginPath()
    ctx.arc(x, 610, 71, 0, 2 * Math.PI)
    ctx.fillStyle = stamped ? blue : paper
    ctx.fill()
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.fillStyle = stamped ? white : ink
    ctx.font = `400 32px ${panel}`
    ctx.fillText(`W${id}`, x, 623)
    ctx.fillStyle = ink
    ctx.font = `700 24px ${readout}`
    ctx.fillText(props.stickerWeeks.includes(id) ? 'ON-TIME STICKER' : stamped ? 'STAMPED' : 'UNSTAMPED', x, 727, 174)
  }

  ctx.textAlign = 'left'
  ctx.fillStyle = ink
  ctx.font = `700 34px ${readout}`
  ctx.fillText(props.passportNumber, 80, 845)
  ctx.fillText(props.milestone === 4 ? '4 / 4 CHALLENGE BUILDS · FINISHER' : `${props.milestone} / 4 CHALLENGE BUILDS ACCEPTED`, 80, 905, 920)
  ctx.fillStyle = blue
  ctx.fillText('makerfaire.in/makewithmakey', 80, 970)
  ready.value = true
}

function downloadPng() {
  error.value = ''
  canvas.value?.toBlob((blob) => {
    if (!blob) {
      error.value = 'Could not save the PNG. Try again.'
      return
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `maker-passport-${props.handle}.png`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}

watch(() => [props.name, props.handle, props.passportNumber, props.stampedWeeks, props.stickerWeeks, props.milestone], paint, { flush: 'post' })
onMounted(() => { void document.fonts.ready.then(paint) })
</script>

<template>
  <section class="share-card">
    <div class="hbox"><h2 class="display-2">Share your passport</h2></div>
    <canvas ref="canvas" width="1080" height="1080" role="img" aria-label="Share card preview with your name, handle, passport number and stamps" />
    <button type="button" class="key key-red" :disabled="!ready" @click="downloadPng">Download PNG</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.share-card { display: grid; justify-items: start; gap: 1rem; }
.share-card .hbox { width: 100%; }
canvas { display: block; width: min(100%, 28rem); height: auto; background: var(--field-yellow); }
</style>
