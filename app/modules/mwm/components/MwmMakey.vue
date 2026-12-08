<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SceneName } from '~/three/scenes'

const props = defineProps<{
  scene: Exclude<Extract<SceneName, `mwm-${string}`>, 'mwm-hero'>
  week?: number
  small?: boolean
}>()

const slot = ref<{ action: (name: string) => string | null } | null>(null)
const unavailable = ref(false)
const status = ref('')
const { view } = useMotion()
// Every Makey slot is at most 22rem; from 1920px wide a rem is at least 1/120 of the screen (18.3vw).
// rem here follows the visitor's default font size, so a larger text setting asks for a larger poster.
const SIZES = '(min-width: 1920px) max(19vw, 22rem), 22rem'
const poster = computed(() => `/img/scenes/${props.scene}${props.week != null && props.week !== 1 ? `-w${props.week}` : ''}`)
</script>

<template>
  <div class="mwm-makey" :class="{ 'is-small': small }">
    <ThreeSceneSlot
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
