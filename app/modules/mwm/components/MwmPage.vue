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
import MwmDocument from './MwmDocument.vue'
import MwmRewards from './MwmRewards.vue'
import MwmBuildDays from './MwmBuildDays.vue'
import MwmRules from './MwmRules.vue'
import MwmGuidelines from './MwmGuidelines.vue'
import MwmJoin from './MwmJoin.vue'
import MwmClosing from './MwmClosing.vue'
import MwmMapPreview from './MwmMapPreview.vue'
import MwmPassportPreview from './MwmPassportPreview.vue'

provideSprintClock()
</script>

<template>
  <div class="mwm">
    <MwmHero />
    <MwmHow />
    <MwmTimeline />
    <MwmChallenges />
    <MwmDocument />
    <MwmRewards />
    <MwmPassportPreview />
    <MwmBuildDays />
    <MwmMapPreview />
    <MwmRules />
    <MwmGuidelines />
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

/* Anchors land below the sticky sheet bar. */
.mwm :deep([id]:is(section, .mwm-anchor)) {
  scroll-margin-top: var(--sheet-bar-h, 4rem);
}
</style>
