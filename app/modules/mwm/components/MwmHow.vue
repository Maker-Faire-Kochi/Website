<script setup lang="ts">
import { HACKTOBERFEST, STEPS, WEEKLY_RHYTHM } from '~~/shared/mwm/schedule'
</script>

<template>
  <section id="how" class="field field-paper" aria-labelledby="how-title">
    <div class="wrap">
      <h2 id="how-title" class="display-2">How it works</h2>

      <ol class="steps">
        <li v-for="(s, i) in STEPS" :key="s.title" class="step">
          <span class="step-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
          <h3 class="display-3 step-title">{{ s.title }}</h3>
          <p class="copy step-text">{{ s.text }}</p>
        </li>
      </ol>

      <div class="how-grid">
        <div class="how-block">
          <h3 class="display-3 block-title">A week of the sprint</h3>
          <dl class="rhythm">
            <div v-for="r in WEEKLY_RHYTHM" :key="r.day" class="rhythm-row">
              <dt class="label">{{ r.day }}</dt>
              <dd>{{ r.text }}</dd>
            </div>
          </dl>
        </div>

        <div class="how-block">
          <h3 id="hf-title" class="display-3 block-title">What we borrow from Hacktoberfest</h3>
          <table class="mwm-table" aria-labelledby="hf-title">
            <thead>
              <tr>
                <th scope="col"><span class="visually-hidden">Aspect</span></th>
                <th scope="col">Hacktoberfest</th>
                <th scope="col">Make with Makey</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in HACKTOBERFEST" :key="r.row">
                <th scope="row">{{ r.row }}</th>
                <td data-label="Hacktoberfest">{{ r.theirs }}</td>
                <td data-label="Make with Makey" class="ours">{{ r.ours }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped src="./mwm-table.css"></style>
<style scoped>
.steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(1.5rem, 3vw, 2.5rem);
  margin: clamp(2rem, 4vw, 3.5rem) 0 0;
  padding: 0;
  list-style: none;
}

.step {
  padding-top: 1rem;
  border-top: 3px solid var(--pn-ink);
}

.step-n {
  display: block;
  font-family: var(--font-panel);
  font-size: clamp(2.5rem, 4vw, 3.5rem);
  line-height: 1;
  color: var(--field-blue);
}

.step-title {
  margin-top: 0.75rem;
}

.step-text {
  margin-top: 0.6rem;
  font-size: 1rem;
  line-height: 1.6;
}

.how-grid {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(2.5rem, 5vw, 5rem);
  margin-top: clamp(3.5rem, 7vw, 6rem);
}

.block-title {
  margin-bottom: 1.25rem;
}

.rhythm {
  margin: 0;
  border-top: 2px solid var(--pn-ink);
}

.rhythm-row {
  padding: 0.9rem 0;
  border-bottom: 1px solid rgba(34, 34, 34, 0.25);
}

.rhythm-row dt {
  color: var(--field-blue);
}

.rhythm-row dd {
  margin: 0.3rem 0 0;
  font-size: 1rem;
  line-height: 1.5;
}

.ours {
  font-weight: 600;
}

@media (max-width: 1100px) {
  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .how-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 540px) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
