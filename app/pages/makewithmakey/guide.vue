<script setup lang="ts">
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import MwmDocument from '~/modules/mwm/components/MwmDocument.vue'
import MwmGuideJudging from '~/modules/mwm/components/MwmGuideJudging.vue'
import MwmRules from '~/modules/mwm/components/MwmRules.vue'
import MwmGuidelines from '~/modules/mwm/components/MwmGuidelines.vue'
import MwmGuideWeek from '~/modules/mwm/components/MwmGuideWeek.vue'
import { EVENT } from '~~/shared/faire'
import { finalLabel, MAX_TEAM_SIZE, REVIEW_HOURS, REWARDS, sprintDates, TOP_PRIZE } from '~~/shared/mwm/schedule'

definePageMeta({ layout: 'form' })
const sprint = useMwmSprint()
const weeks = useMwmWeeks()
const description = 'The Make with Makey sprint guide: how to document your build, judging and awards, the rules and guidelines, and what to expect in each week.'
useSiteSeo('Sprint Guide: Rules, Judging and Documentation · Make with Makey', description)
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Sprint guide', path: '/makewithmakey/guide' }])

// Quick facts: the sprint's key answers as plain server-rendered text, for readers, search and answer engines.
const items = REWARDS.map(r => r.short.replace('Finisher ', '')).map(s => /^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s)
const swag = items.slice(0, -1).join(', ') + ' and ' + items.at(-1)
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Sprint guide</h1></div>
        <nav class="sheet-actions guide-index" aria-label="Guide sections">
          <NuxtLink to="/makewithmakey">Overview</NuxtLink>
          <a href="#document">Document your build</a>
          <a href="#judging">Judging and awards</a>
          <a href="#rules">Rules</a>
          <a href="#guidelines">Guidelines</a>
          <a href="#week">A week of the sprint</a>
          <a href="#hacktoberfest">Hacktoberfest comparison</a>
        </nav>
      </div>
    </header>
    <section id="facts" class="field field-paper" aria-labelledby="facts-title">
      <div class="wrap">
        <h2 id="facts-title" class="display-3">Quick facts</h2>
        <dl class="facts">
          <div><dt>What</dt><dd>A free online build sprint before Maker Faire Kochi: one real-world challenge a week.</dd></div>
          <div><dt>When</dt><dd>Kick-off {{ weeks[0]!.opensLabel }}; challenge weeks {{ sprintDates(sprint) }}. Final deadline {{ finalLabel(sprint) }}.</dd></div>
          <div><dt>Who</dt><dd>Anyone, from anywhere, solo or in a team of {{ MAX_TEAM_SIZE }}. Under-18s need a parent or guardian’s permission.</dd></div>
          <div><dt>Cost</dt><dd>Free to enter.</dd></div>
          <div><dt>Rewards</dt><dd>One per accepted challenge build: {{ swag }}. Top projects win a {{ TOP_PRIZE.reward }}. Claimed in person at the Faire, {{ EVENT.dateLabel }}.</dd></div>
          <div><dt>Review</dt><dd>A reviewer responds within {{ REVIEW_HOURS }} hours.</dd></div>
        </dl>
      </div>
    </section>
    <MwmDocument />
    <MwmGuideJudging />
    <MwmRules />
    <MwmGuidelines />
    <MwmGuideWeek />
  </div>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 0 1.25rem;
  margin: 1rem 0 0;
}
.facts > div { padding-block: 0.75rem; border-top: 1px solid var(--field-blue); }
.facts dt { font-weight: 700; color: var(--field-blue); }
.facts dd { margin: 0.25rem 0 0; line-height: 1.5; }

.guide-index { column-gap: 1.25rem; row-gap: 0; }
.guide-index a { display: inline-flex; align-items: center; min-height: max(44px, 2.75rem); color: inherit; }
</style>
