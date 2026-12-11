<script setup lang="ts">
/**
 * One approved community event. Times are shown in IST from `formatToParts()` with a lowercased
 * day period, so SSR (workerd) and the browser agree. `skeleton` draws the same footprint while loading.
 */
import { eventTypeLabel, type PublicEvent } from '~~/shared/mwm/events'

const props = defineProps<{ event?: PublicEvent, skeleton?: boolean, headingLevel?: 2 | 3 }>()

const IST = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short',
  hour: 'numeric', minute: '2-digit', hour12: true,
})

function parts(iso: string) {
  const p: Record<string, string> = {}
  for (const { type, value } of IST.formatToParts(new Date(iso))) p[type] = value
  return {
    day: `${p.weekday} ${p.day} ${p.month}`,
    time: `${p.hour}:${p.minute} ${(p.dayPeriod ?? '').toLowerCase()}`.trim(),
  }
}

const when = computed(() => {
  if (!props.event) return ''
  const a = parts(props.event.starts_at)
  const b = parts(props.event.ends_at)
  return a.day === b.day ? `${a.day} · ${a.time} – ${b.time}` : `${a.day}, ${a.time} – ${b.day}, ${b.time}`
})
const place = computed(() => !props.event ? ''
  : props.event.district === 'Elsewhere' ? props.event.venue_name : `${props.event.venue_name}, ${props.event.district}`)
</script>

<template>
  <li class="ev-card" :aria-hidden="skeleton || undefined">
    <template v-if="skeleton || !event">
      <LoadingSkeleton :width="12" :height="1" />
      <LoadingSkeleton :width="16" :height="1.75" />
      <LoadingSkeleton :width="9" :height="0.9" />
      <LoadingSkeleton :lines="3" />
      <LoadingSkeleton :width="11" :height="1" />
      <LoadingSkeleton shape="block" :width="11" :height="2.75" />
    </template>
    <article v-else class="ev-article" :aria-labelledby="`ev-${event.id}`">
      <p class="ev-meta">
        <span class="ev-type">{{ eventTypeLabel(event.event_type) }}</span>
        <time :datetime="event.starts_at">{{ when }}</time>
      </p>
      <component :is="headingLevel === 2 ? 'h2' : 'h3'" :id="`ev-${event.id}`" class="ev-title">{{ event.title }}</component>
      <p class="ev-org">
        by <a v-if="event.org_website" :href="event.org_website" target="_blank" rel="noopener noreferrer">{{ event.org_name }}</a>
        <template v-else>{{ event.org_name }}</template>
      </p>
      <p class="ev-desc">{{ event.description }}</p>
      <p class="ev-place">{{ place }}</p>
      <a :href="event.maps_link" class="key ev-map" target="_blank" rel="noopener noreferrer"
        :aria-label="`Open ${event.venue_name} in Google Maps (opens in a new tab)`"><svg class="ev-pin" viewBox="0 0 12 16" aria-hidden="true"><path d="M6 15.2s4.8-5.1 4.8-8.9a4.8 4.8 0 1 0-9.6 0c0 3.8 4.8 8.9 4.8 8.9z" fill="currentColor" /><circle cx="6" cy="6.2" r="1.7" fill="var(--color-red-cta)" /></svg>Open in Google Maps <span class="ev-out" aria-hidden="true">↗</span></a>
    </article>
  </li>
</template>

<style scoped>
.ev-card {
  position: relative;
  isolation: isolate;
  display: grid;
  align-content: start;
  gap: 0.75rem;
  min-width: 0;
  padding: clamp(1rem, 3vw, 1.5rem);
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  overflow-wrap: anywhere;
}

.ev-article { display: grid; align-content: start; gap: 0.5rem; height: 100%; }
.ev-article > p { margin: 0; }

/* The lifted card's ink shadow: a layer under the card, faded in, so only opacity and transform move. */
.ev-card::after {
  position: absolute;
  inset: -0.125rem;
  z-index: -1;
  box-shadow: 0.375rem 0.375rem 0 var(--pn-ink);
  opacity: 0;
  pointer-events: none;
  content: '';
}

.ev-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--field-blue);
}

.ev-type {
  padding: 0.1rem 0.45rem;
  border: 0.125rem solid currentColor;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-size: 0.75rem;
}

.ev-title {
  margin: 0.25rem 0 0;
  font-family: var(--font-panel);
  font-size: 1.375rem;
  font-weight: 400;
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--pn-ink);
}

.ev-org { color: var(--pn-label); }
.ev-org a { color: var(--field-blue); text-underline-offset: 0.15em; }

.ev-desc {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  overflow: hidden;
  line-height: 1.55;
}

.ev-place { font-weight: 700; }
.ev-map { justify-self: start; align-self: end; margin-top: 0.5rem; }
.ev-pin { flex: none; width: 0.75rem; height: 1rem; overflow: visible; }
.ev-out { display: inline-block; }
</style>

<style>
/*
 * Motion, all gated on the root motion state (Pause and reduced motion show every card as it is).
 * - A loaded card is pinned up: it drops into place with a small tilt that settles, and its date
 *   turns down like a tear-off calendar leaf. On the events list this is the TransitionGroup
 *   enter (`ev-enter-active`, not on hydration); on the landing it waits for the region's reveal.
 * - Filtering: cards that stay glide to their new cell (`ev-move`, FLIP), leaving ones lift away.
 * - Hover (mouse only) and keyboard focus lift the card off the board onto an ink shadow; the maps
 *   key's pin drops and the arrow nudges out. `translate`/`rotate` here, `transform` is FLIP's.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] :is(.ev-enter-active, [data-reveal-state='entered'] .ev-card:has(> .ev-article)) {
    animation: ev-card-pin 440ms var(--ease-out) calc(min(var(--ev-i, 0), 5) * 70ms) backwards;
  }

  html[data-motion='running'] :is(.ev-enter-active, [data-reveal-state='entered'] .ev-card) .ev-meta time {
    animation: ev-leaf 420ms var(--ease-out) calc(140ms + min(var(--ev-i, 0), 5) * 70ms) backwards;
    transform-origin: 50% 0;
  }

  /* Below the fold on the landing: hold the first frame until the region is revealed. */
  html[data-motion='running'] [data-reveal-state='pending'] .ev-card:has(> .ev-article) { opacity: 0; }

  html[data-motion='running'] .ev-move { transition: transform 420ms var(--ease-out); }
  html[data-motion='running'] .ev-leave-active { animation: ev-card-off 200ms var(--ease-out) both; pointer-events: none; }

  html[data-motion='running'] .ev-card:has(> .ev-article),
  html[data-motion='running'] .ev-card::after {
    transition: translate 180ms var(--ease-out), rotate 180ms var(--ease-out), opacity 180ms var(--ease-out);
  }

  html[data-motion='running'] .ev-card:has(> .ev-article :focus-visible) { translate: -0.1875rem -0.25rem; }
  html[data-motion='running'] .ev-card:has(> .ev-article :focus-visible)::after { opacity: 1; }

  html[data-motion='running'] .ev-map :is(.ev-pin, .ev-out) { transition: translate 160ms var(--ease-out); }
  html[data-motion='running'] .ev-map:focus-visible .ev-pin { animation: ev-pin-drop 380ms var(--ease-out); }
  html[data-motion='running'] .ev-map:focus-visible .ev-out { translate: 0.125rem -0.125rem; }

  @media (hover: hover) {
    html[data-motion='running'] .ev-card:has(> .ev-article):hover { translate: -0.1875rem -0.25rem; rotate: -0.35deg; }
    html[data-motion='running'] .ev-card:has(> .ev-article):hover::after { opacity: 1; }
    html[data-motion='running'] .ev-map:hover .ev-pin { animation: ev-pin-drop 380ms var(--ease-out); }
    html[data-motion='running'] .ev-map:hover .ev-out { translate: 0.125rem -0.125rem; }
  }
}

@keyframes ev-card-pin {
  from { opacity: 0; translate: 0 -0.75rem; rotate: -1.5deg; }
  60% { opacity: 1; translate: 0 0.0625rem; rotate: 0.3deg; }
  to { opacity: 1; translate: 0 0; rotate: 0deg; }
}

@keyframes ev-leaf {
  from { opacity: 0; transform: perspective(20rem) rotateX(-95deg); }
  55% { opacity: 1; }
  to { opacity: 1; transform: perspective(20rem) rotateX(0deg); }
}

@keyframes ev-card-off {
  to { opacity: 0; translate: 0 -0.5rem; rotate: 1deg; }
}

@keyframes ev-pin-drop {
  0% { translate: 0 -0.45rem; opacity: 0.3; }
  55% { translate: 0 0.0625rem; opacity: 1; }
  75% { translate: 0 -0.0625rem; }
  100% { translate: 0 0; }
}
</style>
