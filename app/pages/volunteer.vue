<script setup lang="ts">
import VolunteerForm from '~/modules/volunteer/components/VolunteerForm.vue'

definePageMeta({ layout: 'form' })

useSiteSeo(
  'Media Team Volunteer — Maker Faire Kochi',
  'Volunteer for the Maker Faire Kochi 2027 media team as a videographer, editor, writer or designer. Open to volunteers from across Kerala.',
)
useBreadcrumbs([{ name: 'Media team volunteer', path: '/volunteer' }])
</script>

<template>
  <VolunteerForm />
</template>
