<script setup lang="ts">
/**
 * App shell only. Page chrome lives in layouts.
 */
import { ANALYTICS_EXCLUDED, useConsent } from '~/composables/useAnalytics'

import { isMwmPath } from '~/utils/mwmPath'

const route = useRoute()
const isMwmDocument = isMwmPath(import.meta.server ? route.path : window.location.pathname)
const { bannerOpen } = useConsent()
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
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <!-- Client-only by construction: bannerOpen is only set after mount. Lazy: its own small chunk. -->
  <LazyConsentBanner v-if="showConsent" />
</template>
