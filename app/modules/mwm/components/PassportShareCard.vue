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
const previewError = ref('')
const exportError = ref('')
const exporting = ref(false)
const preparing = computed(() => !ready.value && !previewError.value)

const textWidth = 952

function fitText(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, font: string, weight = 400) {
  ctx.font = `${weight} ${size}px ${font}`
  const measured = ctx.measureText(text).width
  if (measured > textWidth) ctx.font = `${weight} ${Math.floor(size * textWidth / measured)}px ${font}`
  ctx.fillText(text, 64, y)
}

function paintName(ctx: CanvasRenderingContext2D, font: string) {
  const name = props.name.toUpperCase()
  ctx.font = `400 68px ${font}`
  const rows = Math.min(3, Math.max(1, Math.ceil(ctx.measureText(name).width / textWidth)))
  const size = rows === 1 ? 68 : rows === 2 ? 50 : 36
  const step = size * 1.08
  const letters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(name), ({ segment }) => segment)
    : Array.from(name)
  for (let row = 0; row < rows; row++) {
    const length = Math.ceil(letters.length / (rows - row))
    const space = letters.slice(0, length).lastIndexOf(' ')
    const end = row < rows - 1 && space > length * 0.75 ? space + 1 : length
    fitText(ctx, letters.splice(0, end).join('').trim(), 257 + (row - (rows - 1) / 2) * step, size, font)
  }
}

function paint() {
  if (!canvas.value) return
  const ctx = canvas.value.getContext('2d')
  if (!ctx) {
    previewError.value = 'The share card is unavailable in this browser.'
    ready.value = false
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

  previewError.value = ''
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.fillStyle = blue
  ctx.fillRect(0, 0, 1080, 490)
  ctx.fillRect(0, 490, 20, 590)

  ctx.textAlign = 'left'
  ctx.fillStyle = white
  ctx.font = `700 29px ${readout}`
  ctx.fillText(`MAKE WITH MAKEY · MAKER FAIRE KOCHI ${EVENT.rangeStart.iso.slice(0, 4)}`, 64, 84)
  ctx.fillStyle = yellow
  ctx.font = `400 47px ${panel}`
  ctx.fillText('MAKER PASSPORT', 64, 158)
  ctx.fillStyle = white
  paintName(ctx, panel)
  fitText(ctx, `@${props.handle}`, 332, 38, readout, 600)
  ctx.fillRect(64, 357, 952, 2)
  ctx.font = `700 25px ${readout}`
  ctx.fillText('PASSPORT NUMBER', 64, 402)
  ctx.fillStyle = yellow
  fitText(ctx, props.passportNumber, 453, 45, panel)

  ctx.fillStyle = blue
  ctx.font = `400 38px ${panel}`
  ctx.fillText('WEEKLY STAMPS', 64, 581)

  ctx.textAlign = 'center'
  for (const { id } of WEEKS) {
    const x = 156 + id * 192
    const stamped = props.stampedWeeks.includes(id)
    ctx.save()
    ctx.translate(x, 703)
    if (stamped) ctx.rotate(-8 * Math.PI / 180)
    ctx.strokeStyle = stamped ? blue : ink
    ctx.fillStyle = stamped ? yellow : paper
    ctx.lineWidth = 4
    ctx.fillRect(-75, -49, 150, 98)
    if (!stamped) ctx.setLineDash([7, 7])
    ctx.strokeRect(-75, -49, 150, 98)
    ctx.fillStyle = stamped ? blue : ink
    ctx.font = `400 32px ${panel}`
    ctx.fillText(`W${id}`, 0, 11)
    ctx.restore()
    ctx.fillStyle = ink
    ctx.font = `600 22px ${readout}`
    ctx.fillText(props.stickerWeeks.includes(id) ? 'STICKER EARNED' : stamped ? 'STAMPED' : 'UNSTAMPED', x, 813)
  }

  ctx.textAlign = 'left'
  ctx.fillStyle = blue
  ctx.fillRect(64, 872, 952, 3)
  ctx.font = `700 34px ${readout}`
  ctx.fillText(props.milestone === 4 ? '4 / 4 CHALLENGE BUILDS · FINISHER' : `${props.milestone} / 4 CHALLENGE BUILDS ACCEPTED`, 64, 942)
  ctx.font = `500 32px ${readout}`
  ctx.fillText('makerfaire.in/makewithmakey', 64, 1003)
  ready.value = true
}

async function downloadPng() {
  const preview = canvas.value
  if (!preview || !ready.value || exporting.value) return
  exportError.value = ''
  exporting.value = true
  try {
    const blob = await new Promise<Blob | null>(resolve => preview.toBlob(resolve, 'image/png'))
    if (!blob) {
      exportError.value = 'Could not save the PNG. Try again.'
      return
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `maker-passport-${props.handle}.png`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    exportError.value = 'Could not save the PNG. Try again.'
  } finally {
    exporting.value = false
  }
}

function retryPreview() {
  previewError.value = ''
  void document.fonts.ready.then(paint, paint)
}

watch(() => [props.name, props.handle, props.passportNumber, props.stampedWeeks, props.stickerWeeks, props.milestone], paint, { flush: 'post' })
onMounted(() => {
  document.fonts.addEventListener('loadingdone', paint)
  retryPreview()
})
onBeforeUnmount(() => document.fonts.removeEventListener('loadingdone', paint))
</script>

<template>
  <section class="share-card">
    <h2 class="display-2">Share card</h2>
    <p class="share-note">The image includes your name, handle, passport number and stamps.</p>
    <p class="visually-hidden" role="status">{{ preparing ? 'Loading share card preview…' : '' }}</p>
    <div class="share-preview" :aria-busy="preparing">
      <canvas ref="canvas" width="1080" height="1080" role="img" aria-label="Maker passport share card preview"
        :aria-hidden="!ready" :class="{ 'share-preview-ready': ready }" />
      <Transition name="share-preview">
        <div v-if="preparing" class="share-preparing" aria-hidden="true">
          <LoadingSkeleton shape="block" />
          <span>Preparing your share card…</span>
        </div>
      </Transition>
      <div v-if="previewError" class="share-error">
        <p role="alert">{{ previewError }}</p>
        <button type="button" class="key" @click="retryPreview">Retry preview</button>
      </div>
    </div>
    <button type="button" class="key request-key" :disabled="!ready || exporting" :aria-busy="exporting" @click="downloadPng">Download PNG</button>
    <p v-if="exportError" role="alert">{{ exportError }}</p>
  </section>
</template>

<style scoped>
.share-card {
  container-type: inline-size;
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  border-top: 0.125rem solid var(--field-blue);
  padding-top: 1rem;
  overflow-wrap: anywhere;
}
.share-card .display-2 { font-size: min(1.625rem, 8cqi); color: var(--field-blue); }
.share-note { color: var(--pn-label); }
.share-preview { position: relative; width: min(100%, 28rem); aspect-ratio: 1; }
.share-preparing, .share-error {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  gap: 0.75rem;
  padding: 0.75rem;
  text-align: center;
  border: 0.0625rem solid var(--pn-label);
}
.share-preparing { color: var(--field-blue); background: var(--pn-enamel); }
.share-preparing .loading-skeleton { position: absolute; inset: 0; }
.share-preparing > span:last-child { position: relative; }
canvas { display: block; width: 100%; height: auto; visibility: hidden; }
canvas.share-preview-ready { visibility: visible; }
.share-card .key { color: var(--field-blue); }
.share-card .key:disabled { color: var(--pn-label); cursor: default; }
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .share-card .share-preview-leave-active {
    transition: opacity 220ms ease-out;
  }
  html[data-motion='running'] .share-card .share-preview-leave-to { opacity: 0; }
}
html:not([data-motion='running']) .share-card .share-preview-leave-active { display: none; }
@media (prefers-reduced-motion: reduce) {
  .share-card .share-preview-leave-active { display: none; }
}
</style>
