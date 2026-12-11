<script setup lang="ts">
/** The next few approved community events, soonest first. The full list is /makewithmakey/events. */
import type { PublicEvent } from '~~/shared/mwm/events'
import MwmEventCard from './MwmEventCard.vue'

const SHOWN = 3
const { data, error, status, refresh } = useLazyFetch<{ events: PublicEvent[] }>('/api/mwm/events', {
  key: 'mwm-events',
  credentials: 'omit',
})
const loading = computed(() => !data.value && !error.value)
const all = computed(() => data.value?.events ?? [])
const events = computed(() => all.value.slice(0, SHOWN))
</script>

<template>
  <section id="events" class="field field-paper" aria-labelledby="ev-title">
    <div class="wrap ev-wrap">
      <div class="hbox" data-reveal><h2 id="ev-title" class="display-2">Community events</h2></div>
      <p class="copy ev-lede" data-reveal>Build days, workshops and meetups run by makers across Kerala. Every listing is reviewed by the organizers.</p>

      <p class="visually-hidden" role="status">{{ loading ? 'Loading community events…' : '' }}</p>
      <div class="ev-region" :aria-busy="loading" data-reveal>
        <ul v-if="loading" class="ev-list" aria-hidden="true">
          <MwmEventCard v-for="n in SHOWN" :key="n" skeleton />
        </ul>

        <div v-else-if="error && !data" class="ev-state">
          <p role="alert">Community events are temporarily unavailable.</p>
          <button type="button" class="key key-red request-key" :disabled="status === 'pending'"
            :aria-busy="status === 'pending'" @click="refresh({ dedupe: 'defer' })">Retry</button>
        </div>

        <p v-else-if="!events.length" class="ev-state ev-empty">No events listed yet. Be the first to host one.</p>

        <ul v-else class="ev-list">
          <MwmEventCard v-for="(e, i) in events" :key="e.id" :event="e" :style="{ '--ev-i': i }" />
        </ul>
      </div>

      <div class="ev-actions">
        <NuxtLink to="/makewithmakey/events" class="key key-red">{{ all.length > SHOWN ? `See all ${all.length} events` : 'See all events' }}</NuxtLink>
        <NuxtLink to="/makewithmakey/events/request" class="key">Request an event</NuxtLink>
        <NuxtLink to="/makewithmakey/events/map" class="ev-link">Community map</NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ev-wrap { display: grid; gap: 1rem; }
.ev-lede { max-width: 54ch; margin: 0; }

.ev-region { margin-top: 0.5rem; }

.ev-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}


.ev-state {
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  max-width: 44rem;
  margin: 0;
  padding: 1rem 1.25rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
}

.ev-state p { margin: 0; }

.ev-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
  margin-top: 1rem;
}

.ev-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--field-blue);
  font-weight: 700;
  text-underline-offset: 0.2em;
}
</style>

<style>
/* The text link's underline is drawn: it runs in from the left on hover and focus. */
.mwm-landing .ev-link { text-decoration-color: transparent; }
.mwm-landing .ev-link::after {
  position: absolute;
  inset: auto 0 0.55rem;
  height: 0.125rem;
  background: currentColor;
  transform-origin: 0 50%;
  content: '';
}
.mwm-landing .ev-link:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-landing .ev-link::after {
    transform: scaleX(0.35);
    transition: transform 220ms var(--ease-out);
  }
  html[data-motion='running'] .mwm-landing .ev-link:focus-visible::after { transform: scaleX(1); }
  @media (hover: hover) {
    html[data-motion='running'] .mwm-landing .ev-link:hover::after { transform: scaleX(1); }
  }
}
</style>
