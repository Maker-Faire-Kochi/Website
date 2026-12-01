<script setup lang="ts">
import type { RailStation } from '~/components/MakerHeader.vue'

const SPRINT_STATIONS: readonly RailStation[] = [
  { id: 'top', href: '#top', label: 'The Sprint', n: '00' },
  { id: 'what', href: '#what', label: 'What it is', n: '01' },
  { id: 'drops', href: '#drops', label: 'The Drops', n: '02' },
  { id: 'how', href: '#how', label: 'How it works', n: '03' },
  { id: 'passport', href: '#passport', label: 'Your Passport', n: '04' },
  { id: 'map', href: '#map', label: 'Maker Map', n: '05' },
  { id: 'build-days', href: '#build-days', label: 'Build Days', n: '06' },
  { id: 'rules', href: '#rules', label: 'Rules & Judging', n: '07' },
  { id: 'clock', href: '#clock', label: 'The Clock', n: '08' },
  { id: 'faire', href: '#faire', label: 'On to the Faire', n: '09' },
]

const SPRINT_FOOTER_SECTIONS = SPRINT_STATIONS.map(s => ({ label: s.label, href: s.href }))

const { origin: requestOrigin } = useRequestURL({ xForwardedHost: true, xForwardedProto: true })
const origin = useRuntimeConfig().public.siteUrl || requestOrigin
const ogImage = `${origin}/img/logo/mf-kochi-square-512.png`

useHead({
  meta: [
    { property: 'og:url', content: `${origin}/makewithmakey` },
    { property: 'og:image', content: ogImage },
    { property: 'og:image:width', content: '512' },
    { property: 'og:image:height', content: '512' },
    { property: 'og:image:alt', content: 'Make with Makey — Maker Faire Kochi 2027' },
    { name: 'twitter:image', content: ogImage },
  ],
})
</script>

<template>
  <div class="maker-app">
    <NuxtRouteAnnouncer />
    <a href="#main" class="skip-link">Skip to content</a>
    <MakerHeader
      :links="SPRINT_STATIONS"
      :secondary-cta="{ href: '/makewithmakey/passport', label: 'Passport' }"
      :primary-cta="{ href: '/makewithmakey/register', label: 'Register' }"
    />
    <slot />
    <MakerFooter
      :sections="SPRINT_FOOTER_SECTIONS"
      :extra-link="{ title: 'Main event', label: 'Maker Faire Kochi 2027', href: '/' }"
    />
  </div>
</template>
