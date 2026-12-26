<script setup lang="ts">
/**
 * App shell only. Page chrome lives in layouts.
 */
import { ANALYTICS_EXCLUDED, useConsent } from '~/composables/useAnalytics'

import { isMwmLanding, isMwmPath } from '~/utils/mwmPath'

const route = useRoute()
const isMwmDocument = isMwmPath(import.meta.server ? route.path : window.location.pathname)
const { bannerOpen } = useConsent()
// The loading curtain opens every directly loaded page (homepage, sprint pages, forms...), so a visit
// always goes loading screen, then the page. Not on the SPA-only admin/lab pages, which render no HTML
// on the server for it to be part of, nor on the sprint landing, which opens with Makey's own entrance.
const curtainLabel = ANALYTICS_EXCLUDED.test(route.path) || isMwmLanding(route.path) ? '' : isMwmDocument ? 'Make with Makey' : 'Maker Faire Kochi'

const showConsent = computed(() => !isMwmDocument && bannerOpen.value && !ANALYTICS_EXCLUDED.test(route.path))

// Cloudflare Web Analytics: cookie-free, so no consent needed. Empty token = off.
const cfToken = String(useRuntimeConfig().public.cfBeaconToken || '').trim()
if (cfToken && !isMwmDocument) {
  useHead({
    script: [{
      src: 'https://static.cloudflareinsights.com/beacon.min.js',
      defer: true,
      'data-cf-beacon': JSON.stringify({ token: cfToken }),
    }],
  })
}
</script>

<template>
  <NuxtLoadingIndicator
    aria-hidden="true"
    :height="3"
    color="var(--field-blue)"
    error-color="var(--color-red-cta)"
  />
  <PageLoader v-if="curtainLabel" :label="curtainLabel" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <!-- Client-only by construction: bannerOpen is only set after mount. Lazy: its own small chunk. -->
  <LazyConsentBanner v-if="showConsent" />
</template>

<style>
.nuxt-loading-indicator {
  height: 0.1875rem !important;
  box-shadow: 0 0.0625rem 0 var(--color-white);
}

/* Leaving for a page in another part of the site (a full load, mwm-isolation.client.ts):
   a bar that creeps toward the end until the next page replaces this one. */
html[data-leaving]::before {
  position: fixed;
  inset: 0 0 auto;
  z-index: 999999;
  height: 0.1875rem;
  background: var(--field-blue);
  box-shadow: 0 0.0625rem 0 var(--color-white);
  transform-origin: left;
  animation: leaving-bar 8s cubic-bezier(0.1, 0.7, 0.2, 1) both;
  content: '';
}

@keyframes leaving-bar {
  from { transform: scaleX(0.08); }
  to { transform: scaleX(0.92); }
}

html:not([data-motion='running'])[data-leaving]::before { animation: none; transform: scaleX(0.6); }

@media (prefers-reduced-motion: reduce) {
  html[data-leaving]::before { animation: none; transform: scaleX(0.6); }
}

html:not([data-motion='running']) .nuxt-loading-indicator {
  transform: none !important;
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .nuxt-loading-indicator {
    transform: none !important;
    transition: none !important;
  }
}

/* Keep the spinner's space in the key so its label and neighbours stay put. */
.request-key {
  gap: 0.4rem;
  min-width: max(44px, 2.75rem);
  min-height: max(44px, 2.75rem);
}

.key.request-key {
  font-size: 0.875rem;
  letter-spacing: 0.06em;
}

.request-key::after {
  flex: none;
  inline-size: 0.75rem;
  block-size: 0.75rem;
  border: 0.125rem solid currentColor;
  border-inline-end-color: transparent;
  border-radius: 50%;
  visibility: hidden;
  content: '';
}

.request-key[aria-busy='true'] { cursor: wait; }
.request-key[aria-busy='true']::after { visibility: visible; }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .request-key[aria-busy='true']::after {
    animation: request-key-spin 0.8s linear infinite;
  }
}

@keyframes request-key-spin {
  to { transform: rotate(1turn); }
}

.clerk-load-card {
  display: grid;
  min-block-size: var(--clerk-load-height);
  padding: 1rem;
  border: 0.0625rem solid currentColor;
}

.clerk-load-card > * { grid-area: 1 / 1; min-inline-size: 0; }
.clerk-load-skeleton, .clerk-load-error { display: grid; align-content: center; gap: 0.75rem; }
.clerk-load-error { justify-items: start; }
.clerk-load-form { opacity: 0; }
.clerk-load-form[data-ready='true'] { opacity: 1; }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] :is(.clerk-load-form, .clerk-load-leave-active) {
    transition: opacity 180ms var(--ease-out);
  }

  html[data-motion='running'] .clerk-load-leave-to { opacity: 0; }
}
</style>
