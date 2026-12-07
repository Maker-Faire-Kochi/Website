<script setup lang="ts">
import MwmSubmitForm from '~/modules/mwm/components/MwmSubmitForm.vue'
import { useChallengeFeed } from '~/modules/mwm/composables/useChallengeFeed'

definePageMeta({ layout: 'form' })
const description = 'Submit your Make with Makey build: link its public GitHub repository, choose the challenge week and invite your team.'
useSeoMeta({ title: 'Submit a build · Make with Makey · Maker Faire Kochi', description, ogTitle: 'Submit a build · Make with Makey', ogDescription: description })
// The open weeks come from the server's clock, as on the landing's challenges section.
await useChallengeFeed()
</script>

<template>
  <div class="mwm">
    <MwmSubmitForm />
  </div>
</template>
