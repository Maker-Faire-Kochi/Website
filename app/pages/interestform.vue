<script setup lang="ts">
import InterestForm from '~/modules/interest/components/InterestForm.vue'

definePageMeta({ layout: 'form' })

useSiteSeo(
  'Exhibit, Run a Workshop or Volunteer — Maker Faire Kochi',
  'Exhibit your project, run a workshop, volunteer or partner at Maker Faire Kochi 2027, Kerala’s first licensed Maker Faire, on 5–6 February in Kochi.',
)
useBreadcrumbs([{ name: 'Get involved', path: '/interestform' }])
</script>

<template>
  <InterestForm />
</template>
