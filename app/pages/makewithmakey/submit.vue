<script setup lang="ts">
import MwmSubmitForm from '~/modules/mwm/components/MwmSubmitForm.vue'

definePageMeta({ layout: 'form' })
const description = 'Submit your Make with Makey build: link its public GitHub repository, choose the challenge week and invite your team.'
useSeoMeta({ title: 'Submit a build · Make with Makey · Maker Faire Kochi', description, ogTitle: 'Submit a build · Make with Makey', ogDescription: description })
</script>

<template>
  <div class="mwm">
    <MwmSubmitForm />
  </div>
</template>
