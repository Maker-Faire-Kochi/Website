<script setup lang="ts">
import MwmPage from '~/modules/mwm/components/MwmPage.vue'
import { EVENT } from '~/composables/useCountdown'
import { SPRINT_DATES } from '~~/shared/mwm/schedule'

definePageMeta({ layout: 'form' })
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })

const description = `Make with Makey is a free online build sprint from ${SPRINT_DATES}. Take on four real-world challenges and document your builds in the open. The best builds are shown at the Faire, ${EVENT.rangeStart.label}–${EVENT.rangeEnd.label}.`

useSeoMeta({
  title: 'Make with Makey — online build sprint · Maker Faire Kochi',
  description,
  ogTitle: 'Make with Makey — online build sprint · Maker Faire Kochi',
  ogDescription: description,
})
</script>

<template>
  <MwmPage />
</template>
