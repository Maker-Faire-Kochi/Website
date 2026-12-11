<script setup lang="ts">
import { computed, useId } from 'vue'
import { PHOTO_ACCEPT, usePassportPhoto } from '../composables/usePassportPhoto'
import { useMwmAccount } from '../composables/useMwmAccount'

withDefaults(defineProps<{ title?: string }>(), { title: 'Passport photo' })
const emit = defineEmits<{ saved: [] }>()

const { account } = useMwmAccount()
const { preview, status, progress, message, busy, choose, save, remove, clear } = usePassportPhoto()
const id = useId()
const current = computed(() => account.value?.photoUrl ?? null)
const hasPhoto = computed(() => !!account.value?.hasPhoto)
const shown = computed(() => preview.value || current.value)
const pickLabel = computed(() => preview.value || hasPhoto.value ? 'Choose another photo' : 'Choose a photo')

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  void choose(input.files?.[0] ?? null)
  input.value = '' // Choosing the same file again still fires change.
}

async function onSave() {
  await save()
  if (status.value === 'done') emit('saved')
}
</script>

<template>
  <section class="mwm-photo" :aria-labelledby="`${id}-title`" :aria-busy="busy">
    <h2 :id="`${id}-title`" class="display-2 mwm-photo-title">{{ title }}</h2>
    <p :id="`${id}-hint`" class="mwm-photo-hint">
      <strong>Only you and the organizers see this photo.</strong>
      It never appears on your public passport. We crop it to passport size (35 × 45) on your device and drop
      location data before upload.
    </p>
    <div class="mwm-photo-body">
      <figure class="mwm-photo-frame" :class="{ 'is-empty': !shown }">
        <img v-if="shown" :src="shown" :alt="preview ? 'Preview of your cropped passport photo' : 'Your passport photo'"
          width="600" height="771" decoding="async" />
        <figcaption v-else>No photo yet</figcaption>
      </figure>
      <div class="mwm-photo-actions">
        <label class="mwm-photo-picker">
          <input class="visually-hidden" type="file" :accept="PHOTO_ACCEPT" :disabled="busy" :aria-label="pickLabel"
            :aria-describedby="`${id}-hint ${id}-status`" @change="onFile" />
          <span class="key" :class="{ 'key-red': !hasPhoto && !preview }" aria-hidden="true">{{ pickLabel }}</span>
        </label>
        <button v-if="preview" type="button" class="key key-red request-key" :disabled="busy"
          :aria-busy="status === 'uploading' || status === 'saving'" @click="onSave">
          {{ status === 'error' ? 'Try saving again' : 'Save photo' }}
        </button>
        <button v-if="preview" type="button" class="mwm-photo-text" :disabled="busy" @click="clear('Preview discarded.')">
          Discard preview
        </button>
        <button v-else-if="hasPhoto" type="button" class="mwm-photo-text" :disabled="busy"
          :aria-busy="status === 'removing'" @click="remove">Remove photo</button>
        <progress v-if="status === 'uploading'" class="mwm-photo-bar" max="100" :value="progress"
          aria-label="Photo upload">{{ progress }}%</progress>
      </div>
    </div>
    <p :id="`${id}-status`" class="mwm-photo-status" :class="{ 'is-error': status === 'error' }"
      role="status" aria-live="polite">{{ message }}</p>
  </section>
</template>

<style scoped>
.mwm-photo {
  container-type: inline-size;
  display: grid;
  gap: 0.75rem;
  border-top: 0.125rem solid var(--field-blue);
  padding-top: 1rem;
  overflow-wrap: anywhere;
}
.mwm-photo-title { font-size: min(1.625rem, 8cqi); color: var(--field-blue); }
.mwm-photo-hint { color: var(--pn-ink); font-size: 0.9375rem; line-height: 1.45; }
.mwm-photo-hint strong { display: block; }
.mwm-photo-body { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 1rem; }
.mwm-photo-frame {
  flex: none;
  display: grid;
  place-items: center;
  width: 8.75rem;
  aspect-ratio: 35 / 45;
  margin: 0;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  overflow: hidden;
}
.mwm-photo-frame.is-empty { border-style: dashed; color: var(--pn-label); font-size: 0.875rem; text-align: center; padding: 0.5rem; }
.mwm-photo-frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
.mwm-photo-actions { display: grid; justify-items: start; align-content: start; gap: 0.5rem; flex: 1 1 12rem; min-width: 0; }
.mwm-photo-picker { position: relative; max-width: 100%; cursor: pointer; }
.mwm-photo-picker .key { max-width: 100%; text-align: center; line-height: 1.2; }
.mwm-photo-picker:has(input:focus-visible) .key { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.1875rem; }
.mwm-photo-picker:has(input:disabled) { cursor: default; }
.mwm-photo-picker:has(input:disabled) .key { opacity: 0.65; pointer-events: none; }
.mwm-photo-actions .key:disabled { cursor: wait; }
.mwm-photo-text {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--field-blue);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 0.18em;
  cursor: pointer;
}
.mwm-photo-text:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }
.mwm-photo-text:disabled { cursor: default; opacity: 0.65; }
.mwm-photo-bar { width: min(100%, 14rem); height: 0.875rem; accent-color: var(--field-blue); }
.mwm-photo-status { min-block-size: 1.5em; font-size: 0.9375rem; }
.mwm-photo-status:empty { min-block-size: 0; }
.mwm-photo-status.is-error {
  border-inline-start: 0.1875rem solid var(--pn-ink);
  padding-inline-start: 0.75rem;
  font-weight: 600;
}
</style>
