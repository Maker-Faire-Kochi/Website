<script setup lang="ts">
definePageMeta({ layout: 'sprint' })

useSeoMeta({
  title: 'Make with Makey — Four-Week Online Build Sprint · Maker Faire Kochi',
  description:
    'Make with Makey: a free four-week online build sprint (21 December 2026 – 20 January 2027) leading into Maker Faire Kochi 2027. Build in the open, earn your Maker Passport stamps.',
})
</script>

<template>
  <PageLoader />
  <BitsClickSpark />
  <main id="main" tabindex="-1">
    <SprintHero />
    <SprintWhat />
    <SprintDrops />
    <SprintHow />
    <SprintPassportPreview />
    <SprintMapPreview />
    <SprintBuildDays />
    <SprintRules />
    <SprintClock />
    <SprintFaire />
  </main>
</template>
