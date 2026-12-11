<script setup lang="ts">
import MwmRegisterForm from '~/modules/mwm/components/MwmRegisterForm.vue'

definePageMeta({ layout: 'form' })
const description = 'Register for Make with Makey, the free online build sprint before Maker Faire Kochi: sign in, add your details and get a maker passport.'
useSiteSeo('Register · Make with Makey · Maker Faire Kochi', description)
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Register', path: '/makewithmakey/register' }])
</script>

<template>
  <div class="mwm">
    <MwmRegisterForm />
  </div>
</template>
