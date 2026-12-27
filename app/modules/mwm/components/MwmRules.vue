<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { rules } from '~~/shared/mwm/schedule'

const sprint = useMwmSprint()
</script>

<template>
  <section id="rules" class="field field-paper" aria-labelledby="rules-title">
    <div class="wrap rules">
      <div>
        <div class="hbox"><h2 id="rules-title" class="display-2">Rules</h2></div>
        <p class="copy rules-note">See the <a href="#document">documentation checklist</a> and <a href="#guidelines">guidelines</a> before you submit.</p>
        <MwmMakey scene="mwm-rules" />
      </div>
      <ol class="rules-list">
        <li v-for="(r, i) in rules(sprint)" :key="r">
          <span class="rule-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
          <span>{{ r }}</span>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.rules {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.rules-note {
  margin-top: 1.25rem;
  font-size: 1rem;
  color: var(--pn-label);
}

.rules-note a {
  color: var(--focus-ring);
  text-decoration: underline;
}

.rules-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--pn-ink);
}

.rules-list li {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  gap: 1rem;
  padding: 1rem 0;
  border-bottom: 1px solid rgba(34, 34, 34, 0.25);
  font-size: 1.0625rem;
  line-height: 1.55;
}

.rule-n {
  font-family: var(--font-panel);
  font-size: 1.25rem;
  line-height: 1.3;
  color: var(--field-blue);
}

@media (max-width: 900px) {
  .rules {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
