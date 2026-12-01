<script setup lang="ts">
import { BUILD_DAYS, SPRINT_PRIVACY } from '~~/shared/sprint/constants'

definePageMeta({ layout: 'sprint-sheet' })

useSeoMeta({
  title: 'Host Kit — Make with Makey · Maker Faire Kochi',
  description: 'Host a local Saturday build day for Make with Makey: space-lead requirements, mentors, components shelf, 3D printer availability, and hosting checklist.',
})

const requirements = [
  {
    num: '01',
    title: 'Space lead',
    detail: 'One dedicated coordinator to open the space, welcome makers, track safety, and share a brief wrap-up with the Maker Faire Kochi team.',
  },
  {
    num: '02',
    title: 'Two to three mentors',
    detail: '2–3 hands-on mentors (electronics, software, fabrication, or craft) available to help teams unblock prototypes and review README documentation.',
  },
  {
    num: '03',
    title: 'Components shelf',
    detail: 'Basic prototyping supplies: jumper wires, breadboards, resistors, LEDs, soldering irons, multimeters, cardboard, tape, and hand tools.',
  },
  {
    num: '04',
    title: '3D printer availability',
    detail: 'At least one working FDM 3D printer (or laser cutter / workshop bench) with PLA filament so makers can iterate enclosures and brackets.',
  },
]

const checklist = [
  'Confirm your Saturday build day date(s) between 26 December 2026 and 16 January 2027.',
  'Verify reliable Wi-Fi, power strips, and seating for 10–30 makers.',
  'Confirm 2–3 mentors and one space lead are scheduled for the full session.',
  'Stock the shared components shelf and check 3D printer bed levelling & filament.',
  'Brief makers on safety, open-source licensing, and the 10-section README requirement.',
  'Keep an attendance log (no public sharing without explicit consent).',
]
</script>

<template>
  <div class="host-page">
    <section class="field field-yellow host-hero">
      <div class="wrap host-hero-in">
        <div>
          <p class="label host-kicker">Make with Makey · Host Kit</p>
          <h1 class="display host-title">Host a Saturday build space.</h1>
        </div>
        <p class="lede host-lede">
          Make with Makey is online — run an optional offline build space at your Fab Lab, college tinkering lab, or community makerspace alongside TinkerSpace, Kochi &amp; Calicut.
        </p>
      </div>
    </section>

    <section class="field field-paper host-body">
      <div class="wrap host-grid">
        <div>
          <h2 class="display-2">What a host space needs</h2>
          <ol class="req-list">
            <li v-for="r in requirements" :key="r.num" class="req-item">
              <span class="req-num" aria-hidden="true">{{ r.num }}</span>
              <div>
                <h3 class="display-3">{{ r.title }}</h3>
                <p class="copy req-detail">{{ r.detail }}</p>
              </div>
            </li>
          </ol>
        </div>

        <aside class="host-side">
          <div class="side-card">
            <p class="label side-eyebrow">Hosting checklist</p>
            <ul class="host-checklist">
              <li v-for="item in checklist" :key="item">{{ item }}</li>
            </ul>
          </div>

          <div class="side-card">
            <p class="label side-eyebrow">Build day dates</p>
            <ul class="host-dates">
              <li v-for="d in BUILD_DAYS" :key="d.iso">
                <time :datetime="d.iso">{{ d.label }}</time>
              </li>
            </ul>
            <p class="host-contact">
              To register your makerspace as a host, email
              <a :href="`mailto:${SPRINT_PRIVACY.contactEmail}`">{{ SPRINT_PRIVACY.contactEmail }}</a>.
            </p>
          </div>
        </aside>
      </div>
    </section>
  </div>
</template>

<style scoped>
.host-hero {
  padding: clamp(3rem, 7vw, 6rem) 0;
}

.host-hero-in {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 2rem;
  align-items: end;
}

.host-kicker {
  color: var(--pn-ink);
}

.host-title {
  margin-top: 0.65rem;
}

.host-lede {
  color: var(--field-blue);
}

.host-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.req-list {
  margin: 2rem 0 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--pn-ink);
}

.req-item {
  display: grid;
  grid-template-columns: 3.5rem minmax(0, 1fr);
  gap: 1rem;
  padding: 1.5rem 0;
  border-bottom: 1px solid var(--color-hairline);
}

.req-num {
  font-family: var(--font-panel);
  font-size: 1.75rem;
  line-height: 1;
  color: var(--field-blue);
}

.req-detail {
  margin-top: 0.5rem;
  color: var(--pn-label);
}

.host-side {
  display: grid;
  gap: 1.5rem;
}

.side-card {
  padding: 1.75rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
}

.side-eyebrow {
  color: var(--field-blue);
}

.host-checklist,
.host-dates {
  margin: 1rem 0 0;
  padding-left: 1.25rem;
  display: grid;
  gap: 0.6rem;
  font-size: 0.98rem;
  line-height: 1.5;
}

.host-contact {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-hairline);
  font-size: 0.95rem;
  line-height: 1.5;
}

.host-contact a {
  color: var(--field-blue);
  font-weight: 600;
  text-decoration: underline;
}

@media (max-width: 900px) {
  .host-hero-in,
  .host-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
