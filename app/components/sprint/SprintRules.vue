<script setup lang="ts">
import {
  JUDGING_RUBRIC,
  PARTICIPATION_RULES,
  SPRINT_AWARDS,
  SPRINT_LICENCES,
  SPRINT_WINNERS_DATE,
} from '~~/shared/sprint/constants'
</script>

<template>
  <section id="rules" class="field field-paper" aria-labelledby="rules-title">
    <div class="wrap">
      <p class="label rules-eyebrow">07 · Rules &amp; Judging</p>
      <h2 id="rules-title" class="display-2">Fair play, open licences, and how builds are scored.</h2>

      <div class="rules-grid">
        <div class="rules-col">
          <h3 class="display-3">Participation rules</h3>
          <ul class="rules-list">
            <li v-for="rule in PARTICIPATION_RULES" :key="rule">{{ rule }}</li>
          </ul>

          <h3 class="display-3 rules-sub">Approved licences</h3>
          <p class="copy rules-licence-copy">
            Code: <strong>{{ SPRINT_LICENCES.code.join(' / ') }}</strong>. Hardware &amp; design files: <strong>{{ SPRINT_LICENCES.hardware.join(' / ') }}</strong>.
          </p>
        </div>

        <div class="rules-col">
          <h3 class="display-3">Judging rubric</h3>
          <table class="rubric-table">
            <caption class="visually-hidden">Judging criteria and points</caption>
            <thead>
              <tr>
                <th scope="col">Criterion</th>
                <th scope="col" class="num-col">Points</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in JUDGING_RUBRIC" :key="row.criterion">
                <td>{{ row.criterion }}</td>
                <td class="num-col">{{ row.points }}</td>
              </tr>
            </tbody>
          </table>

          <h3 class="display-3 rules-sub">Awards</h3>
          <ul class="awards-list">
            <li v-for="a in SPRINT_AWARDS" :key="a.title" class="award-row">
              <strong>{{ a.title }}</strong>
              <span>Prize: {{ a.prize }}</span>
            </li>
          </ul>
          <p class="winners-date">Winners announcement date: <strong>{{ SPRINT_WINNERS_DATE }}</strong></p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rules-eyebrow {
  color: var(--color-cyan-text);
}

#rules-title {
  margin-top: 0.75rem;
}

.rules-grid {
  margin-top: 2.5rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.rules-list {
  margin: 1rem 0 0;
  padding-left: 1.25rem;
  display: grid;
  gap: 0.65rem;
  font-size: 1rem;
  line-height: 1.55;
  color: var(--pn-ink);
}

.rules-sub {
  margin-top: 2rem;
}

.rules-licence-copy {
  margin-top: 0.75rem;
}

.rubric-table {
  width: 100%;
  margin-top: 1rem;
  border-collapse: collapse;
  border-top: 2px solid var(--pn-ink);
  border-bottom: 2px solid var(--pn-ink);
}

.rubric-table th,
.rubric-table td {
  padding: 0.75rem 0.5rem;
  text-align: left;
  border-bottom: 1px solid var(--color-hairline);
  font-size: 0.98rem;
}

.rubric-table th {
  font-size: 0.8125rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--pn-label);
}

.num-col {
  text-align: right !important;
  font-family: var(--font-panel);
  color: var(--field-blue);
}

.awards-list {
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--pn-ink);
}

.award-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--color-hairline);
  font-size: 0.98rem;
}

.award-row span {
  color: var(--pn-label);
}

.winners-date {
  margin-top: 0.9rem;
  font-size: 0.95rem;
  color: var(--pn-label);
}

@media (max-width: 900px) {
  .rules-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
