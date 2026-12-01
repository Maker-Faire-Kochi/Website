<script setup lang="ts">
const highlights = [
  {
    num: '04',
    label: 'Weeks & challenges',
    text: 'One new problem drops every Monday from 21 December 2026, plus Week 0 “Hello Maker” on 14 December.',
  },
  {
    num: '01–02',
    label: 'Solo or duo',
    text: 'Build on your own or team up with one partner. Every week stays open until 20 January 2027, 23:59 IST.',
  },
  {
    num: '100%',
    label: 'Open documentation',
    text: 'Ship real hardware or software with a reproducible README, bill of materials, and an open-source licence.',
  },
  {
    num: '48h',
    label: 'Human review',
    text: 'Mentors review every submission within 48 hours and stamp your Maker Passport or share clear feedback.',
  },
]
</script>

<template>
  <section id="what" class="field field-paper screen" aria-labelledby="what-title">
    <div class="wrap what-grid">
      <div class="what-head">
        <p class="label what-eyebrow">01 · What it is</p>
        <h2 id="what-title" class="display-2 what-title">A four-week build sprint into Maker Faire Kochi.</h2>
        <p class="lede what-lede">
          Online from anywhere — with optional offline build days at TinkerSpace, Kochi &amp; Calicut.
        </p>
      </div>

      <div class="what-body">
        <p class="copy">
          Make with Makey is a free, online four-week build sprint leading into Maker Faire Kochi 2027. Each week brings a grounded, real-world prompt. Pick one challenge or build all four, document your work in the open on GitHub, and earn physical stickers, badges, and a T-shirt to claim at the Faire.
        </p>
        <p class="copy">
          Whether your bench holds a soldering iron, a sewing machine, a 3D printer, or a laptop, the goal is the same: make something that works, explain how others can build it too, and bring it to the Maker Faire community.
        </p>

        <dl class="what-stats">
          <div v-for="item in highlights" :key="item.label" class="stat-cell">
            <dt class="stat-num">{{ item.num }}</dt>
            <dd class="stat-body">
              <strong class="stat-label">{{ item.label }}</strong>
              <span>{{ item.text }}</span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
.what-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.what-eyebrow {
  color: var(--color-cyan-text);
}

.what-title {
  margin-top: 0.75rem;
  color: var(--pn-ink);
}

.what-lede {
  margin-top: 1.25rem;
  color: var(--field-blue);
}

.what-stats {
  margin: 2.25rem 0 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-top: 2px solid var(--pn-ink);
  border-bottom: 2px solid var(--pn-ink);
}

.stat-cell {
  padding: 1.25rem 1.25rem 1.25rem 0;
  border-bottom: 1px solid var(--color-hairline);
}

.stat-cell:nth-child(even) {
  padding-left: 1.25rem;
  border-left: 1px solid var(--color-hairline);
}

.stat-cell:nth-last-child(-n+2) {
  border-bottom: 0;
}

.stat-num {
  font-family: var(--font-panel);
  font-size: clamp(1.75rem, 3vw, 2.5rem);
  line-height: 1;
  color: var(--field-blue);
}

.stat-body {
  margin: 0.6rem 0 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--pn-label);
}

.stat-label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--pn-ink);
}

@media (max-width: 900px) {
  .what-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .what-stats {
    grid-template-columns: minmax(0, 1fr);
  }

  .stat-cell:nth-child(even) {
    padding-left: 0;
    border-left: 0;
  }

  .stat-cell:nth-last-child(-n+2) {
    border-bottom: 1px solid var(--color-hairline);
  }

  .stat-cell:last-child {
    border-bottom: 0;
  }
}
</style>
