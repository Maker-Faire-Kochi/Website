<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SceneName } from '~/three/scenes'

const props = defineProps<{
  scene: Exclude<Extract<SceneName, `mwm-${string}`>, 'mwm-hero'>
  week?: number
  small?: boolean
}>()

const slot = ref<{ action: (name: string) => string | null } | null>(null)
const unavailable = ref(false)
const status = ref('')
const { view, state, init } = useMotion()
// Every Makey slot is at most 22rem; from 1920px wide a rem is at least 1/120 of the screen (18.3vw).
// rem here follows the visitor's default font size, so a larger text setting asks for a larger poster.
const SIZES = '(min-width: 1920px) max(19vw, 22rem), 22rem'
const poster = computed(() => `/img/scenes/${props.scene}${props.week != null && props.week !== 1 ? `-w${props.week}` : ''}`)

/**
 * Pure loops (no input, no state) play as pre-rendered alpha videos (scripts/render-loops.mjs): the
 * video decoder costs a fraction of drawing them live every frame. Each video starts on the poster's
 * pose, so the poster hands over without a jump. Plays only on screen, while motion runs, and not
 * under Save-Data; anything else keeps the poster.
 */
const LOOPS = new Set(['mwm-stamp'])
const loop = LOOPS.has(props.scene)
const video = ref<HTMLVideoElement | null>(null)
const playing = ref(false)
let onScreen = false
let io: IntersectionObserver | null = null

function sync() {
  const v = video.value
  if (!v) return
  if (!onScreen || state.value !== 'running') return v.pause()
  if (!v.src) {
    // Safari and every iOS browser are WebKit: HEVC with alpha. Others: VP9 with alpha.
    // ponytail: UA sniff, because Chrome on a Mac also says it plays HEVC but drops its alpha.
    const ua = navigator.userAgent
    const webkit = /iP(hone|ad|od)/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|Android/.test(ua))
    v.src = `/video/${props.scene}.${webkit ? 'mov' : 'webm'}`
  }
  v.play().catch(() => {})
}

onMounted(() => {
  if (!loop || (navigator as any).connection?.saveData) return
  init()
  io = new IntersectionObserver(([e]) => {
    onScreen = Boolean(e?.isIntersecting)
    sync()
  })
  io.observe(video.value!)
})
watch(state, sync)
onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <div class="mwm-makey" :class="{ 'is-small': small }">
    <div v-if="loop" class="mwm-makey-slot mwm-loop" aria-hidden="true">
      <picture>
        <source type="image/avif" :srcset="`${poster}-768.avif 768w, ${poster}-1440.avif 1440w`" :sizes="SIZES">
        <img :src="`${poster}-768.webp`" :srcset="`${poster}-768.webp 768w, ${poster}-1440.webp 1440w`" :sizes="SIZES" alt="" loading="lazy" decoding="async">
      </picture>
      <video ref="video" :class="{ 'is-playing': playing }" muted loop playsinline disablepictureinpicture preload="none" @playing="playing = true" />
    </div>
    <ThreeSceneSlot
      v-else
      ref="slot"
      :scene="scene"
      :poster="poster"
      :data-week="week"
      :sizes="SIZES"
      class="mwm-makey-slot"
      aria-hidden="true"
      @unavailable="unavailable = true"
    />
    <template v-if="scene === 'mwm-drop'">
      <button
        type="button"
        class="key mwm-replay"
        :class="{ 'is-hidden': unavailable || view === 'reduced' }"
        :disabled="unavailable || view !== 'running'"
        @click="status = slot?.action('replay') ?? ''"
      >Replay crate</button>
      <span class="visually-hidden" aria-live="polite">{{ status }}</span>
    </template>
  </div>
</template>

<style scoped>
.mwm-makey {
  width: min(100%, 22rem, 40vw);
}

.mwm-makey.is-small {
  width: min(100%, 10rem, 40svh);
}

.mwm-makey-slot {
  width: 100%;
  aspect-ratio: 1;
}

.mwm-loop {
  position: relative;
}

.mwm-loop img,
.mwm-loop video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Over the poster only once frames arrive, so a slow load never shows an empty box. */
.mwm-loop video {
  opacity: 0;
}

.mwm-loop video.is-playing {
  opacity: 1;
}

.mwm-replay {
  max-width: 100%;
}

.mwm-replay.is-hidden {
  visibility: hidden;
}

@media (max-width: 900px) {
  .mwm-makey:not(.is-small) {
    width: min(100%, 18rem, 40svh);
  }
}
</style>
