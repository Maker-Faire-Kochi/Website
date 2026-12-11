<script setup lang="ts">
import { EVENT } from '~~/shared/faire'
</script>

<template>
  <section id="visit" class="field field-paper" aria-labelledby="visit-title">
    <div class="wrap visit">
      <h2 id="visit-title" class="display-2">Plan your visit</h2>
      <dl class="visit-answers">
        <div>
          <dt>When and where is Maker Faire Kochi 2027?</dt>
          <dd>
            <time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time>
            at <a :href="EVENT.venueMapUrl">{{ EVENT.venueLabel }}</a>, North Kalamassery, {{ EVENT.place }}.
            {{ EVENT.gatesLabel }}.
          </dd>
        </div>
        <div>
          <dt>Is Maker Faire Kochi free?</dt>
          <dd>Yes, admission to Maker Faire Kochi is free.</dd>
        </div>
        <div>
          <dt>What can I see and do at the Faire?</dt>
          <dd>Explore maker exhibits, try hands-on workshops and watch live demonstrations in robotics, electronics, craft and more.</dd>
        </div>
        <div>
          <dt>How can I take part?</dt>
          <dd>
            <NuxtLink to="/interestform">Share your interest</NuxtLink> in exhibiting, running a workshop, volunteering or partnering.
            You can also enter <NuxtLink to="/makewithmakey">Make with Makey</NuxtLink>, the free online build sprint before the Faire.
          </dd>
        </div>
      </dl>
      <CommunityPartners class="visit-partners" />
    </div>
  </section>
</template>

<style scoped>
.visit {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 1.5rem clamp(2rem, 5vw, 5rem);
}

.visit-answers { margin: 0; }
.visit-partners { grid-column: 2; }

.visit-answers > div {
  padding-block: 1rem;
  border-top: 1px solid var(--pn-ink);
}

.visit-answers dt {
  font-weight: 700;
  color: var(--field-blue);
}

.visit-answers dd {
  margin: 0.35rem 0 0;
  line-height: 1.55;
}

.visit-answers a { text-underline-offset: 0.18em; }

@media (max-width: 720px) {
  .visit { grid-template-columns: minmax(0, 1fr); }
  .visit-partners { grid-column: 1; }
}
</style>
