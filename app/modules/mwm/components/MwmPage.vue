<script setup lang="ts">
/**
 * /makewithmakey: the online build sprint before Maker Faire Kochi. Every fact
 * comes from the shared schedule, the challenge feed or EVENT. The
 * fields alternate like the homepage: yellow, then blue, with paper and ink
 * between them.
 */
import { provideSprintClock } from '../composables/useSprintClock'
import MwmHero from './MwmHero.vue'
import MwmHow from './MwmHow.vue'
import MwmTimeline from './MwmTimeline.vue'
import MwmChallenges from './MwmChallenges.vue'
import MwmRewards from './MwmRewards.vue'
import MwmBuildDays from './MwmBuildDays.vue'
import MwmJoin from './MwmJoin.vue'
import MwmClosing from './MwmClosing.vue'
import MwmMapPreview from './MwmMapPreview.vue'
import MwmPassportPreview from './MwmPassportPreview.vue'

provideSprintClock()

// These sections moved to the guide: old links (first load or a later hash change) follow them.
const route = useRoute()
const MOVED: Record<string, string> = {
  '#document': '#document', '#rules': '#rules', '#guidelines': '#guidelines', '#judging': '#judging',
  '#rubric-title': '#judging', '#hf-title': '#hacktoberfest',
}
function toGuide(hash: string) {
  const target = MOVED[hash]
  if (target) void navigateTo('/makewithmakey/guide' + target, { replace: true })
}
onMounted(() => toGuide(window.location.hash))
watch(() => route.hash, toGuide)
</script>

<template>
  <div class="mwm">
    <MwmHero />
    <MwmHow />
    <MwmChallenges />
    <MwmTimeline />
    <MwmRewards />
    <div class="mwm-previews">
      <MwmPassportPreview />
      <MwmMapPreview />
    </div>
    <MwmBuildDays />
    <MwmJoin />
    <MwmClosing />
  </div>
</template>

<style scoped>
/* A section heading beside other content sizes to its own column, so a long
   word ("CHALLENGES", about 9.7em) never runs into its neighbour. */
.mwm :deep(.hbox) {
  container-type: inline-size;
}

.mwm :deep(.hbox > .display-2) {
  font-size: min(clamp(2rem, 4.2vw, 3.75rem), 10cqi);
}

.mwm-previews {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 740px) {
  .mwm-previews { grid-template-columns: minmax(0, 1fr); }
}
</style>
