<script setup lang="ts">
/**
 * "Download passport": the open passport (identity page + stamps and rewards) as a PNG, in two shapes.
 * The canvas is the preview AND the file. The photo comes from the owner-only, same-origin
 * `GET /api/mwm/photo`, so the canvas is never tainted; without it Makey's silhouette stands in.
 */
import { EVENT } from '~/composables/useCountdown'
import { REWARDS, WEEK_IDS, type WeekId } from '~~/shared/mwm/schedule'
import type { PassportStamp } from '~~/shared/mwm/types'
import { drawPassport, loadPassportFonts, PASSPORT_FORMATS, type PassportArt, type PassportFormat } from '../composables/drawPassport'

const props = defineProps<{
  name: string
  handle: string
  passportNumber: string
  issued: string | null
  designation: string | null
  district: string | null
  stamps: PassportStamp[]
  milestone: number
  finisher: boolean
  hasPhoto: boolean
  /** Changes when the photo is replaced, so the image picks up the new one. */
  photoVersion: string | null
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const format = ref<PassportFormat>('landscape')
const fontsReady = ref(false)
const ready = ref(false)
const photo = shallowRef<ImageBitmap | null>(null)
const photoNote = ref('')
const loadingPhoto = ref(false)
const busy = ref<'' | 'download' | 'share'>('')
const status = ref('')
const error = ref('')
const canShareFiles = ref(false)
const preparing = computed(() => !ready.value && !error.value)
const size = computed(() => PASSPORT_FORMATS[format.value])

const weeks = useMwmWeeks()
const art = computed<PassportArt>(() => ({
  name: props.name, handle: props.handle, passportNumber: props.passportNumber, issued: props.issued,
  designation: props.designation, district: props.district, milestone: props.milestone, finisher: props.finisher,
  stamps: props.stamps.map(({ week, stamped_at }) => ({ week, stamped_at })), photo: photo.value,
  weeks: weeks.value, year: EVENT.rangeStart.iso.slice(0, 4),
}))

// The text alternative for the (aria-hidden) preview.
const description = computed(() => {
  const weeks = props.stamps.map(({ week }) => `week ${week}`)
  const earned = REWARDS.filter(({ builds }) => props.milestone >= builds).map(({ short }) => short.toLowerCase())
  return [
    `Preview of your maker passport as an open book, ${format.value === 'story' ? 'pages stacked for a story' : 'side by side'}.`,
    `Identity page: ${photo.value ? 'your photo' : 'a Makey placeholder instead of a photo'}, ${props.name}, @${props.handle}, passport number ${props.passportNumber}.`,
    weeks.length ? `Stamps for ${weeks.join(', ')} of ${WEEK_IDS.length}.` : 'No stamps yet.',
    earned.length ? `Rewards earned: ${earned.join(', ')}.` : 'No rewards earned yet.',
  ].join(' ')
})

function paint() {
  const el = canvas.value
  if (!el || !fontsReady.value) return
  const ctx = el.getContext('2d')
  if (!ctx) {
    error.value = 'This browser cannot draw the passport image.'
    return
  }
  el.width = size.value.width
  el.height = size.value.height
  try {
    drawPassport(ctx, art.value, format.value)
    error.value = ''
    ready.value = true
  } catch {
    error.value = 'Could not draw your passport. Try again.'
    ready.value = false
  }
}

async function loadPhoto() {
  photo.value?.close()
  photo.value = null
  photoNote.value = ''
  if (!props.hasPhoto) return
  loadingPhoto.value = true
  try {
    const res = await fetch('/api/mwm/photo', { credentials: 'same-origin', cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    photo.value = await createImageBitmap(await res.blob())
  } catch {
    photoNote.value = 'Your photo could not be loaded, so the image shows Makey in its place.'
  } finally {
    loadingPhoto.value = false
  }
}

function pngBlob(): Promise<Blob | null> {
  return new Promise(resolve => canvas.value ? canvas.value.toBlob(resolve, 'image/png') : resolve(null))
}
const fileName = computed(() => `maker-passport-${props.handle}${format.value === 'story' ? '-story' : ''}.png`)

async function download() {
  if (!ready.value || busy.value) return
  busy.value = 'download'
  status.value = 'Preparing your PNG…'
  error.value = ''
  try {
    const blob = await pngBlob()
    if (!blob) throw new Error('empty')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName.value
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    status.value = `Saved ${fileName.value}.`
  } catch {
    status.value = ''
    error.value = 'Could not save the PNG. Try again.'
  } finally {
    busy.value = ''
  }
}

async function share() {
  if (!ready.value || busy.value) return
  busy.value = 'share'
  error.value = ''
  status.value = 'Opening the share sheet…'
  try {
    const blob = await pngBlob()
    if (!blob) throw new Error('empty')
    const file = new File([blob], fileName.value, { type: 'image/png' })
    if (!navigator.canShare?.({ files: [file] })) throw new Error('unsupported')
    await navigator.share({ files: [file], title: 'My maker passport' })
    status.value = 'Shared.'
  } catch (err) {
    status.value = ''
    if ((err as Error)?.name !== 'AbortError') error.value = 'Could not share the image. Use Download passport instead.'
  } finally {
    busy.value = ''
  }
}

watch([art, format], paint, { flush: 'post' })
watch(() => [props.hasPhoto, props.photoVersion], () => { void loadPhoto() })
onMounted(async () => {
  try {
    const probe = new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' })
    canShareFiles.value = typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [probe] })
  } catch { /* no Web Share */ }
  // A face that finishes loading late (slow network) repaints, so the PNG never keeps a fallback font.
  document.fonts.addEventListener('loadingdone', paint)
  await Promise.all([loadPassportFonts().catch(() => {}), loadPhoto()])
  fontsReady.value = true
  paint()
})
onBeforeUnmount(() => {
  document.fonts.removeEventListener('loadingdone', paint)
  photo.value?.close()
})
</script>

<template>
  <section class="passport-download" aria-labelledby="passport-download-title">
    <h2 id="passport-download-title" class="display-2">Download passport</h2>
    <p class="pd-note">A picture of your open passport: photo, name, handle, passport number, stamps and rewards.</p>
    <fieldset class="pd-formats" :disabled="!!busy">
      <legend>Format</legend>
      <label v-for="(spec, id) in PASSPORT_FORMATS" :key="id" class="pd-format">
        <input v-model="format" type="radio" name="passport-format" :value="id">
        <span><strong>{{ spec.label }}</strong> <small>{{ spec.detail }}</small></span>
      </label>
    </fieldset>
    <figure class="pd-preview" :data-format="format" :aria-busy="preparing">
      <canvas ref="canvas" :width="size.width" :height="size.height" aria-hidden="true" :class="{ 'pd-ready': ready }" />
      <div v-if="preparing" class="pd-preparing" aria-hidden="true">
        <LoadingSkeleton shape="block" />
        <span>Drawing your passport…</span>
      </div>
      <figcaption class="visually-hidden">{{ description }}</figcaption>
    </figure>
    <p v-if="photoNote" class="pd-quiet">{{ photoNote }}</p>
    <div class="pd-actions">
      <button type="button" class="key key-red request-key" :disabled="!ready || !!busy" :aria-busy="busy === 'download'" @click="download">
        Download passport
      </button>
      <button v-if="canShareFiles" type="button" class="key request-key" :disabled="!ready || !!busy" :aria-busy="busy === 'share'" @click="share">
        Share image
      </button>
    </div>
    <p class="pd-status" role="status">{{ preparing ? (loadingPhoto ? 'Loading your photo…' : 'Drawing your passport…') : status }}</p>
    <p v-if="error" class="pd-error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.passport-download {
  container-type: inline-size;
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  min-width: 0;
  border-top: 0.125rem solid var(--field-blue);
  padding-top: 1rem;
  overflow-wrap: anywhere;
}
.passport-download .display-2 { font-size: min(1.625rem, 8cqi); color: var(--field-blue); }
.pd-note, .pd-quiet { color: var(--pn-label); }
.pd-quiet { font-size: 0.875rem; }
.pd-formats { display: grid; gap: 0.375rem; width: 100%; min-width: 0; border: 0; }
.pd-formats legend { margin-bottom: 0.375rem; font-size: 0.875rem; font-weight: 700; color: var(--field-blue); }
.pd-format {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: max(44px, 2.75rem);
  padding: 0.5rem 0.75rem;
  border: 0.0625rem solid var(--pn-label);
  background: var(--color-white);
  color: var(--pn-ink);
  cursor: pointer;
}
.pd-format:has(:checked) { background: var(--field-blue); border-color: var(--field-blue); color: var(--on-blue); color-scheme: dark; }
.pd-format:has(:focus-visible) { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }
.pd-formats:disabled .pd-format { cursor: default; }
.pd-format input { flex: none; width: 1.125rem; height: 1.125rem; margin: 0; accent-color: var(--field-yellow); }
.pd-format small { font-size: 0.875rem; }
.pd-preview { position: relative; width: min(100%, 28rem); margin: 0; aspect-ratio: 2000 / 1300; }
.pd-preview[data-format='story'] { width: min(100%, 15rem); aspect-ratio: 1080 / 1920; }
.pd-preview canvas { display: block; width: 100%; height: 100%; visibility: hidden; }
.pd-preview canvas.pd-ready { visibility: visible; }
.pd-preparing {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  padding: 0.75rem;
  border: 0.0625rem solid var(--pn-label);
  background: var(--pn-enamel);
  color: var(--field-blue);
  text-align: center;
}
.pd-preparing .loading-skeleton { position: absolute; inset: 0; }
.pd-preparing > span:last-child { position: relative; }
.pd-actions { display: flex; flex-wrap: wrap; gap: 0.625rem; }
.pd-actions .key { max-width: 100%; line-height: 1.2; text-align: center; }
.pd-actions .key:not(.key-red) { color: var(--field-blue); }
.pd-actions .key:disabled { cursor: default; }
.pd-status { min-block-size: 1.5em; font-size: 0.9375rem; }
.pd-error { font-size: 0.9375rem; border-inline-start: 0.1875rem solid var(--pn-ink); padding-inline-start: 0.75rem; }
</style>
