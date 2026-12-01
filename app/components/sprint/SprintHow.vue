<script setup lang="ts">
import { DOCUMENTATION_CHECKLIST, SPRINT_LICENCES } from '~~/shared/sprint/constants'

const steps = [
  {
    n: '01',
    title: 'Build',
    text: 'Pick any unlocked challenge week. Build a working prototype — solo or as a duo — online from anywhere, or drop into an offline build day at TinkerSpace, Kochi & Calicut.',
  },
  {
    n: '02',
    title: 'Document',
    text: 'Publish a public GitHub repository with an approved open licence and all 10 README sections so anyone can reproduce it.',
  },
  {
    n: '03',
    title: 'Submit',
    text: 'Sign in with GitHub, paste your repo and working demo video links, and run the automated repository check.',
  },
  {
    n: '04',
    title: 'Get stamped',
    text: 'Reviewers check your build within 48 hours. Accepted builds earn a stamp in your Maker Passport — or clear notes to resubmit.',
  },
]
</script>

<template>
  <section id="how" class="field field-paper" aria-labelledby="how-title">
    <div class="wrap">
      <p class="label how-eyebrow">03 · How it works</p>
      <h2 id="how-title" class="display-2 how-title">Build. Document. Submit. Get stamped.</h2>

      <ol class="steps-grid">
        <li v-for="s in steps" :key="s.n" class="step-card">
          <span class="step-num" aria-hidden="true">{{ s.n }}</span>
          <h3 class="display-3 step-title">{{ s.title }}</h3>
          <p class="step-text">{{ s.text }}</p>
        </li>
      </ol>

      <div class="how-extras">
        <details class="checklist-box">
          <summary class="checklist-summary">
            <span>Required 10-part documentation checklist</span>
            <span class="label checklist-hint">Expand</span>
          </summary>
          <ol class="checklist-list">
            <li v-for="item in DOCUMENTATION_CHECKLIST" :key="item.id" class="checklist-item">
              <span class="check-num">{{ item.num }}</span>
              <div>
                <strong>{{ item.title }}</strong>
                <span class="check-hint">{{ item.hint }}</span>
              </div>
            </li>
          </ol>
        </details>

        <div class="licence-box">
          <p class="label licence-eyebrow">Open licences</p>
          <dl class="licence-dl">
            <div>
              <dt>Code</dt>
              <dd>{{ SPRINT_LICENCES.code.join(' or ') }}</dd>
            </div>
            <div>
              <dt>Hardware &amp; design files</dt>
              <dd>{{ SPRINT_LICENCES.hardware.join(' or ') }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.how-eyebrow {
  color: var(--color-cyan-text);
}

.how-title {
  margin-top: 0.75rem;
}

.steps-grid {
  margin: 2.5rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 2px solid var(--pn-ink);
  border-bottom: 2px solid var(--pn-ink);
}

.step-card {
  padding: 1.5rem 1.25rem 1.75rem;
  border-left: 1px solid var(--pn-ink);
}

.step-card:first-child {
  padding-left: 0;
  border-left: 0;
}

.step-num {
  display: block;
  font-family: var(--font-panel);
  font-size: 2rem;
  line-height: 1;
  color: var(--field-blue);
}

.step-title {
  margin-top: 0.75rem;
}

.step-text {
  margin-top: 0.65rem;
  font-size: 0.98rem;
  line-height: 1.55;
  color: var(--pn-label);
}

.how-extras {
  margin-top: 2.25rem;
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
  gap: 1.5rem 2.5rem;
  align-items: start;
}

.checklist-box {
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
}

.checklist-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1.1rem 1.25rem;
  min-height: 52px;
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
}

.checklist-hint {
  color: var(--color-cyan-text);
}

.checklist-list {
  margin: 0;
  padding: 0 1.25rem 1.25rem;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem 1.5rem;
  border-top: 1px solid var(--color-hairline);
  padding-top: 1.1rem;
}

.checklist-item {
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
  font-size: 0.95rem;
}

.check-num {
  font-family: var(--font-panel);
  font-size: 0.95rem;
  color: var(--field-blue);
  flex: none;
}

.check-hint {
  display: block;
  font-size: 0.85rem;
  color: var(--pn-label);
}

.licence-box {
  padding: 1.25rem 1.5rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
}

.licence-eyebrow {
  color: var(--color-cyan-text);
}

.licence-dl {
  margin: 0.9rem 0 0;
  display: grid;
  gap: 0.85rem;
}

.licence-dl dt {
  font-size: 0.8125rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--pn-label);
}

.licence-dl dd {
  margin: 0.2rem 0 0;
  font-family: var(--font-panel);
  font-size: 1.15rem;
  color: var(--pn-ink);
}

@media (max-width: 900px) {
  .steps-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .step-card:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }

  .step-card:nth-child(1),
  .step-card:nth-child(2) {
    border-bottom: 1px solid var(--pn-ink);
  }

  .how-extras {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .steps-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .step-card {
    padding-left: 0;
    border-left: 0;
    border-bottom: 1px solid var(--pn-ink);
  }

  .step-card:last-child {
    border-bottom: 0;
  }

  .checklist-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
