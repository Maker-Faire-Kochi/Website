<script setup lang="ts">
/**
 * /makewithmakey: the online build sprint before Maker Faire Kochi. Every fact
 * comes from the shared schedule, the challenge feed or EVENT.
 */
import { EVENT } from '~~/shared/faire'
import { FINAL_LABEL } from '~~/shared/mwm/schedule'
import { provideSprintClock } from '../composables/useSprintClock'
import MwmHero from './MwmHero.vue'
import MwmHow from './MwmHow.vue'
import MwmSwagTrack from './MwmSwagTrack.vue'
import MwmTimeline from './MwmTimeline.vue'
import MwmChallenges from './MwmChallenges.vue'
import MwmRewards from './MwmRewards.vue'
import MwmBuildDays from './MwmBuildDays.vue'
import MwmEvents from './MwmEvents.vue'
import MwmJoin from './MwmJoin.vue'

provideSprintClock()

const landing = ref<HTMLElement | null>(null)
useReveal(landing)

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
  <div ref="landing" class="mwm mwm-landing">
    <PageLoader label="Make with Makey" poster-selector=".hero-art .scene-poster img" />
    <MwmHero />
    <nav class="mwm-jump" aria-label="On this page">
      <div class="wrap">
        <a href="#how">How it works</a>
        <a href="#swag">Rewards</a>
        <a href="#timeline">Timeline</a>
        <a href="#challenges">Challenges</a>
        <a href="#passport">Passport</a>
        <a href="#build-days">Build days</a>
        <a href="#events">Events</a>
        <a href="#sprint-faq">Sprint FAQ</a>
      </div>
    </nav>
    <MwmHow class="mwm-landing-section" />
    <MwmSwagTrack />
    <MwmTimeline />
    <MwmChallenges class="mwm-landing-section" />
    <MwmRewards class="mwm-landing-section" />
    <MwmBuildDays class="mwm-landing-section" />
    <MwmEvents class="mwm-landing-section" />
    <MwmJoin />
    <section id="sprint-faq" class="field field-paper" aria-labelledby="sprint-faq-title">
      <div class="wrap">
        <h2 id="sprint-faq-title" class="display-2">Sprint FAQ</h2>
        <dl class="sprint-answers">
          <div>
            <dt>Is Make with Makey free, and can I join on my own?</dt>
            <dd>Yes. <NuxtLink to="/makewithmakey/register">Register for free</NuxtLink> and build on your own or with one registered teammate.</dd>
          </div>
          <div>
            <dt>When are submissions due?</dt>
            <dd>The final submission deadline is {{ FINAL_LABEL }}. See the <NuxtLink to="/makewithmakey/guide#document">submission and documentation requirements</NuxtLink>.</dd>
          </div>
          <div>
            <dt>How does the sprint connect to Maker Faire Kochi?</dt>
            <dd>Selected builds will be showcased at <NuxtLink to="/#visit">Maker Faire Kochi</NuxtLink> on {{ EVENT.dateLabel }}. Meet the Faire’s <NuxtLink to="/#organizers">organizing partners</NuxtLink>.</dd>
          </div>
        </dl>
        <CommunityPartners class="sprint-partners" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.mwm > .mwm-landing-section {
  padding-block: clamp(2.75rem, 6vw, 5.5rem);
}

.mwm-jump {
  position: relative;
  z-index: 1;
  border-block: 1px solid var(--field-blue);
  background: var(--pn-enamel);
  color: var(--field-blue);
}

.mwm-jump .wrap { display: flex; flex-wrap: wrap; gap: 0 clamp(0.7rem, 4vw, 3rem); }

.mwm-jump a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-size: 0.875rem;
  font-weight: 700;
  text-underline-offset: 0.2em;
}

.mwm > [id], .mwm :deep(#passport) {
  scroll-margin-top: calc(var(--sheet-bar-h, 4rem) + 0.5rem);
}

.sprint-answers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: 1.25rem;
  margin: 1.5rem 0 0;
}

.sprint-answers > div { padding-top: 1rem; border-top: 1px solid var(--field-blue); }
.sprint-answers dt { font-weight: 700; color: var(--field-blue); }
.sprint-answers dd { margin: 0.35rem 0 0; line-height: 1.55; }
.sprint-answers a { text-underline-offset: 0.18em; }
.sprint-partners { margin-top: 1.5rem; border-top-color: var(--field-blue); }

/* A section heading beside other content sizes to its own column, so a long
   word ("CHALLENGES", about 9.7em) never runs into its neighbour. */
.mwm :deep(.hbox) {
  container-type: inline-size;
}

.mwm :deep(.hbox > .display-2) {
  font-size: min(clamp(2rem, 4.2vw, 3.75rem), 10cqi);
}
</style>

<style>
html:not([data-motion='running']) .mwm-landing .key { transition: none; }
html:not([data-motion='running']) .mwm-landing .key:is(:active, .is-down) { transform: none; }

@media (prefers-reduced-motion: reduce) {
  .mwm-landing .key:is(:active, .is-down) { transform: none; }
}

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-landing [data-reveal]:not([data-reveal='effect']) {
    --mwm-reveal-delay: min(calc(var(--reveal-i, 0) * 65ms), 260ms);
  }

  html[data-motion='running'] .mwm-landing [data-reveal-state='entered']:not([data-reveal='effect']) {
    animation: mwm-rise 320ms var(--ease-out) var(--mwm-reveal-delay) backwards;
  }

  html[data-motion='running'] .mwm-landing .phase-lamp {
    animation: mwm-phase-lamp 2s ease-in-out infinite;
  }

  html[data-motion='running'] .mwm-landing .build-outline[data-reveal-state='entered'] .build-district {
    animation: mwm-fade-in 400ms var(--ease-out) backwards;
  }

  html[data-motion='running'] .mwm-landing .build-outline:is([data-reveal-state='pending'], [data-reveal-state='entered']) .build-leader {
    stroke-dasharray: 1;
  }

  html[data-motion='running'] .mwm-landing .build-outline[data-reveal-state='pending'] .build-leader {
    stroke-dashoffset: 1;
  }

  html[data-motion='running'] .mwm-landing .build-outline[data-reveal-state='entered'] .build-leader {
    animation: mwm-leader-draw 440ms var(--ease-out) 70ms backwards;
  }

  html[data-motion='running'] .mwm-landing .build-outline[data-reveal-state='entered'] .build-pulse {
    animation: mwm-pin-pulse 440ms var(--ease-out) 150ms;
  }

  html[data-motion='running'] .mwm-landing .tl-row.is-now[data-reveal-state='entered']::before {
    animation: mwm-week-slide 400ms var(--ease-out) backwards;
  }

  html[data-motion='running'] .mwm-landing .tl-row.is-now[data-reveal-state='entered'] > span {
    animation: mwm-fade-in 300ms var(--ease-out) 230ms backwards;
  }

  html[data-motion='running'] .mwm-landing .ch-copy[data-reveal-state='entered'] .ch-badge.is-open {
    animation: mwm-badge-pulse 320ms var(--ease-out) var(--mwm-reveal-delay);
  }

  html[data-motion='running'] .mwm-landing .ch-card::before,
  html[data-motion='running'] .mwm-landing :is(.ch-copy, .mwm-join-panel) {
    transform: translateY(var(--mwm-card-lift, 0));
    transition: transform 180ms var(--ease-out);
  }

  html[data-motion='running'] .mwm-landing :is(.ch-card, .mwm-join-panel)::after {
    position: absolute;
    inset: -0.125rem;
    z-index: -2;
    box-shadow: 0.375rem 0.375rem 0 var(--pn-ink);
    opacity: var(--mwm-card-shadow, 0);
    transition: opacity 180ms var(--ease-out);
    pointer-events: none;
    content: '';
  }

  html[data-motion='running'] .mwm-landing .ch-card::after {
    transform: translateY(var(--mwm-card-lift, 0));
    transition: transform 180ms var(--ease-out), opacity 180ms var(--ease-out);
  }

  html[data-motion='running'] .mwm-landing :is(.ch-card, .mwm-join-panel):has(:focus-visible) {
    --mwm-card-lift: -0.25rem;
    --mwm-card-shadow: 1;
  }

  @media (hover: hover) {
    html[data-motion='running'] .mwm-landing :is(.ch-card, .mwm-join-panel):hover {
      --mwm-card-lift: -0.25rem;
      --mwm-card-shadow: 1;
    }
  }
}

@keyframes mwm-rise {
  from { translate: 0 0.5rem; }
  to { translate: 0 0; }
}

@keyframes mwm-phase-lamp {
  50% { opacity: 0.35; }
}

@keyframes mwm-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes mwm-leader-draw {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}

@keyframes mwm-pin-pulse {
  from { opacity: 0.9; transform: scale(1); }
  to { opacity: 0; transform: scale(2.8); }
}

@keyframes mwm-week-slide {
  from { transform: translateX(-100%); }
  to { transform: translateX(0); }
}

@keyframes mwm-badge-pulse {
  45% { transform: scale(1.045); }
}
</style>
