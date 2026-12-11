<script setup lang="ts">
/**
 * One approved event, opened from a dot, the list or `?event=<id>`. Only `PublicEvent` fields (the
 * `toPublicEvent()` allow-list) are shown. "Copy link" copies this page's URL with `?event=<id>`.
 */
import { eventTypeLabel, type PublicEvent } from '~~/shared/mwm/events'
import { districtLabel, eventWhen } from './mapData'

const props = defineProps<{ event: PublicEvent }>()
const emit = defineEmits<{ close: [] }>()

const heading = ref<HTMLElement | null>(null)
const copied = ref<'idle' | 'done' | 'failed'>('idle')
let copiedTimer: ReturnType<typeof setTimeout> | undefined

const when = computed(() => eventWhen(props.event.starts_at, props.event.ends_at))
const place = computed(() => props.event.district === 'Elsewhere'
  ? props.event.venue_name
  : `${props.event.venue_name}, ${districtLabel(props.event.district)}`)

function shareUrl() {
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('event', props.event.id)
  return url.toString()
}
async function copyLink() {
  clearTimeout(copiedTimer)
  try {
    await navigator.clipboard.writeText(shareUrl())
    copied.value = 'done'
  }
  catch {
    copied.value = 'failed'
  }
  copiedTimer = setTimeout(() => {
    copied.value = 'idle'
  }, 2400)
}
watch(() => props.event.id, () => {
  copied.value = 'idle'
})
onBeforeUnmount(() => clearTimeout(copiedTimer))
defineExpose({ focus: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <article class="ev-detail" :aria-labelledby="`map-ev-${event.id}`" @keydown.esc.stop.prevent="emit('close')">
    <div class="ev-top">
      <button type="button" class="back" @click="emit('close')">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>
        Back to the list
      </button>
    </div>
    <p class="ev-meta"><span class="ev-type">{{ eventTypeLabel(event.event_type) }}</span><time :datetime="event.starts_at">{{ when }}</time></p>
    <h3 :id="`map-ev-${event.id}`" ref="heading" class="ev-title" tabindex="-1">{{ event.title }}</h3>
    <dl class="ev-facts">
      <div><dt>Where</dt><dd>{{ place }}<template v-if="event.address"><br><span class="ev-address">{{ event.address }}</span></template></dd></div>
      <div>
        <dt>Host</dt>
        <dd>
          <a v-if="event.org_website" :href="event.org_website" target="_blank" rel="noopener noreferrer">{{ event.org_name }}<span class="visually-hidden"> (opens in a new tab)</span></a>
          <template v-else>{{ event.org_name }}</template>
        </dd>
      </div>
    </dl>
    <p v-if="event.description" class="ev-desc">{{ event.description }}</p>
    <div class="ev-actions">
      <a :href="event.maps_link" class="key key-red" target="_blank" rel="noopener noreferrer"
        :aria-label="`Open ${event.venue_name} in Google Maps (opens in a new tab)`">Open in Google Maps</a>
      <button type="button" class="key" @click="copyLink">{{ copied === 'done' ? 'Link copied' : copied === 'failed' ? 'Copy failed' : 'Copy link' }}</button>
    </div>
    <p class="visually-hidden" role="status">{{ copied === 'done' ? 'Link to this event copied.' : copied === 'failed' ? 'Could not copy the link.' : '' }}</p>
  </article>
</template>

<style scoped>
.ev-detail { display: grid; gap: 0.6rem; justify-items: start; min-width: 0; }
.ev-detail p { margin: 0; }
.back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  margin-left: -0.25rem;
  padding: 0 0.5rem 0 0.25rem;
  border: 0;
  background: none;
  color: var(--field-blue);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.back svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; }
.back:hover { text-decoration: underline; text-underline-offset: 0.15em; }
.ev-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.6rem; font-size: 0.875rem; color: var(--pn-label); }
.ev-type {
  padding: 0.1rem 0.45rem;
  border: 0.125rem solid var(--field-blue);
  color: var(--field-blue);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.ev-title {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: clamp(1.25rem, 1.1rem + 0.6vw, 1.625rem);
  line-height: var(--lh-display);
  color: var(--pn-ink);
  overflow-wrap: anywhere;
}
.ev-title:focus { outline: none; }
.ev-title:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.2rem; }
.ev-facts { display: grid; gap: 0.4rem; margin: 0; width: 100%; }
.ev-facts div { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: 0.5rem; padding-top: 0.4rem; border-top: 0.0625rem solid var(--color-hairline); }
.ev-facts dt { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--pn-label); padding-top: 0.15rem; }
.ev-facts dd { margin: 0; overflow-wrap: anywhere; }
.ev-facts a { color: var(--field-blue); text-underline-offset: 0.15em; }
.ev-address { font-size: 0.875rem; color: var(--pn-label); }
.ev-desc {
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.9375rem;
  overflow-wrap: anywhere;
}
.ev-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-top: 0.25rem; }
:is(.back, .ev-facts a):focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
</style>
