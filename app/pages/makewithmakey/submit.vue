<script setup lang="ts">
import MwmSubmitForm from '~/modules/mwm/components/MwmSubmitForm.vue'

definePageMeta({ layout: 'form' })
const description = 'Submit your Make with Makey build: link its public GitHub repository and demo video, choose the challenge week and invite your teammate.'
useSiteSeo('Submit a build · Make with Makey · Maker Faire Kochi', description)
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Submit a build', path: '/makewithmakey/submit' }])
</script>

<template>
  <div class="mwm">
    <MwmSubmitForm />
  </div>
</template>
