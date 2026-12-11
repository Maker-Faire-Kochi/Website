<script setup lang="ts">
import MwmEventRequestForm from '~/modules/mwm/components/MwmEventRequestForm.vue'

definePageMeta({ layout: 'form' })
const description = 'Host a Make with Makey event in your Kerala district: a build day, workshop, meetup or talk. Organizers review every request before it is listed.'
useSiteSeo('Host an event · Make with Makey', description)
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Events', path: '/makewithmakey/events' }, { name: 'Host an event', path: '/makewithmakey/events/request' }])
</script>

<template>
  <div class="mwm">
    <MwmEventRequestForm />
  </div>
</template>
