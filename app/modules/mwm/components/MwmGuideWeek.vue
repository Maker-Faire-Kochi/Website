<script setup lang="ts">
import { hacktoberfest, weeklyRhythm } from '~~/shared/mwm/schedule'

const sprint = useMwmSprint()
</script>

<template>
  <section id="week" class="field field-paper" aria-labelledby="week-title">
    <div class="wrap how-grid">
      <div class="how-block">
        <div class="hbox"><h2 id="week-title" class="display-3 block-title">A week of the sprint</h2></div>
        <dl class="rhythm">
          <div v-for="r in weeklyRhythm(sprint)" :key="r.day" class="rhythm-row">
            <dt class="label">{{ r.day }}</dt>
            <dd>{{ r.text }}</dd>
          </div>
        </dl>
      </div>

      <article id="hacktoberfest" class="how-block" aria-labelledby="hf-title">
        <div class="hbox"><h2 id="hf-title" class="display-3 block-title">Hacktoberfest and Make with Makey</h2></div>
        <table class="mwm-table" aria-labelledby="hf-title">
          <thead>
            <tr>
              <th scope="col"><span class="visually-hidden">Aspect</span></th>
              <th scope="col">Hacktoberfest</th>
              <th scope="col">Make with Makey</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in hacktoberfest(sprint)" :key="r.row">
              <th scope="row">{{ r.row }}</th>
              <td data-label="Hacktoberfest">{{ r.theirs }}</td>
              <td data-label="Make with Makey" class="ours">{{ r.ours }}</td>
            </tr>
          </tbody>
        </table>
        <p><a href="https://hacktoberfest.com/activities">Hacktoberfest 2026 activities</a></p>
      </article>
    </div>
  </section>
</template>

<style scoped src="./mwm-table.css"></style>
<style scoped>
.how-grid {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(2.5rem, 5vw, 5rem);
}

.block-title {
  margin-bottom: 1.25rem;
  font-size: min(clamp(1.5rem, 3vw, 2.5rem), 8cqi);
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
  .how-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
