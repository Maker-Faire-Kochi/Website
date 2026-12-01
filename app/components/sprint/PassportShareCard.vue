<script setup lang="ts">
import qrcode from 'qrcode-generator'
import type { SprintPassportPublic } from '~~/shared/sprint/types'

const props = defineProps<{
  passport: SprintPassportPublic
}>()

const canvasEl = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

function drawCard() {
  const canvas = canvasEl.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const SIZE = 1080
  canvas.width = SIZE
  canvas.height = SIZE

  // Campaign yellow ground
  ctx.fillStyle = '#FFE86C'
  ctx.fillRect(0, 0, SIZE, SIZE)

  // Ink frame
  ctx.strokeStyle = '#222222'
  ctx.lineWidth = 10
  ctx.strokeRect(36, 36, SIZE - 72, SIZE - 72)

  // Blue header band
  ctx.fillStyle = '#2B19D9'
  ctx.fillRect(36, 36, SIZE - 72, 220)

  ctx.fillStyle = '#FFE86C'
  ctx.font = '400 72px "Dela Gothic One", "Arial Black", sans-serif'
  ctx.fillText('MAKE WITH MAKEY', 80, 145)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '700 28px Inter, system-ui, sans-serif'
  ctx.fillText('MAKER FAIRE KOCHI 2027 · MAKER PASSPORT', 80, 205)

  // Maker info
  ctx.fillStyle = '#222222'
  ctx.font = '400 64px "Dela Gothic One", "Arial Black", sans-serif'
  ctx.fillText(props.passport.name.toUpperCase().slice(0, 22), 80, 360)

  ctx.fillStyle = '#2B19D9'
  ctx.font = '700 32px Inter, system-ui, sans-serif'
  ctx.fillText(`@${props.passport.handle} · ${props.passport.city}, ${props.passport.district}`, 80, 420)

  // Stamp circles
  const weeks = [0, 1, 2, 3, 4]
  weeks.forEach((w, idx) => {
    const cx = 160 + idx * 190
    const cy = 620
    const stamped = props.passport.stamps.some(s => s.week === w)
    ctx.beginPath()
    ctx.arc(cx, cy, 72, 0, Math.PI * 2)
    ctx.fillStyle = stamped ? '#C4121A' : '#F6F6F3'
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = '#222222'
    ctx.stroke()

    ctx.fillStyle = stamped ? '#FFFFFF' : '#5A6169'
    ctx.font = '400 32px "Dela Gothic One", "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`W${w}`, cx, cy + 12)
  })
  ctx.textAlign = 'left'

  // Footer & QR
  ctx.fillStyle = '#222222'
  ctx.font = '700 28px Inter, system-ui, sans-serif'
  ctx.fillText(`PASSPORT NO. ${props.passport.passportNumber}`, 80, 860)
  ctx.fillText(`${props.passport.stamps.length} / 5 STAMPS EARNED`, 80, 910)
  ctx.fillStyle = '#555555'
  ctx.font = '600 24px Inter, system-ui, sans-serif'
  ctx.fillText('makerfaire.in/makewithmakey', 80, 965)

  const qr = qrcode(0, 'M')
  qr.addData('https://makerfaire.in/makewithmakey')
  qr.make()
  const n = qr.getModuleCount()
  const qrSize = 190
  const cell = qrSize / n
  const qx = SIZE - 80 - qrSize
  const qy = SIZE - 80 - qrSize
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(qx - 10, qy - 10, qrSize + 20, qrSize + 20)
  ctx.fillStyle = '#222222'
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(qx + c * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell))
      }
    }
  }

  ready.value = true
}

function downloadPng() {
  const canvas = canvasEl.value
  if (!canvas) return
  const url = canvas.toDataURL('image/png')
  const a = document.createElement('a')
  a.href = url
  a.download = `maker-passport-${props.passport.handle}.png`
  a.click()
}

onMounted(() => {
  document.fonts?.ready.then(drawCard)
  drawCard()
})
</script>

<template>
  <div class="share-card-box">
    <h3 class="display-3">1080×1080 Share Card</h3>
    <p class="copy share-note">Generated in your browser — never uploaded.</p>
    <canvas ref="canvasEl" class="share-canvas" aria-label="1080 by 1080 Maker Passport share card preview" />
    <div class="share-actions">
      <button type="button" class="key key-red" :disabled="!ready" @click="downloadPng">
        Download PNG
      </button>
    </div>
  </div>
</template>

<style scoped>
.share-card-box {
  margin-top: 2.5rem;
  padding-top: 2rem;
  border-top: 2px solid var(--pn-ink);
  display: grid;
  gap: 1rem;
  justify-items: start;
}

.share-note {
  color: var(--pn-label);
}

.share-canvas {
  width: min(100%, 24rem);
  height: auto;
  border: 2px solid var(--pn-ink);
}
</style>
