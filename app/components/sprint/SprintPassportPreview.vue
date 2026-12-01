<script setup lang="ts">
import { SPRINT_REWARDS } from '~~/shared/sprint/constants'
</script>

<template>
  <section id="passport" class="field field-yellow" aria-labelledby="passport-title">
    <div class="wrap passport-grid">
      <div class="passport-copy">
        <p class="label passport-eyebrow">04 · Your Passport</p>
        <h2 id="passport-title" class="display-2">Earn stamps. Claim physical rewards.</h2>
        <p class="copy passport-intro">
          Every accepted challenge stamps your digital Maker Passport. Bring your passport to Maker Faire Kochi to claim your physical stickers, badges, and Make with Makey T-shirt in person.
        </p>

        <ol class="reward-ladder">
          <li v-for="r in SPRINT_REWARDS" :key="r.id" class="reward-row">
            <span class="reward-threshold">{{ r.threshold }}</span>
            <strong class="reward-name">{{ r.reward }}</strong>
            <span class="reward-note">{{ r.note }}</span>
          </li>
        </ol>

        <div class="passport-actions">
          <NuxtLink to="/makewithmakey/passport" class="key key-red">Open Passport</NuxtLink>
          <NuxtLink to="/makewithmakey/register" class="key">Register for sprint</NuxtLink>
        </div>
      </div>

      <div class="passport-card" aria-hidden="true">
        <div class="passport-cover">
          <span class="passport-tag label">Maker Faire Kochi · 2027</span>
          <span class="passport-book-title display-3">Maker Passport</span>
          <div class="passport-stamps-preview">
            <span class="stamp-slot is-lit">W0</span>
            <span class="stamp-slot">W1</span>
            <span class="stamp-slot">W2</span>
            <span class="stamp-slot">W3</span>
            <span class="stamp-slot">W4</span>
          </div>
          <span class="passport-foot label">Claim rewards in person at the Faire</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.passport-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: center;
}

.passport-eyebrow {
  color: var(--field-blue);
}

#passport-title {
  margin-top: 0.75rem;
}

.passport-intro {
  margin-top: 1.1rem;
}

.reward-ladder {
  margin: 1.75rem 0 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--field-blue);
}

.reward-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0.25rem 1rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid rgba(43, 25, 217, 0.35);
}

.reward-threshold {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--field-blue);
}

.reward-name {
  font-family: var(--font-panel);
  font-size: 1.05rem;
  color: var(--pn-ink);
}

.reward-note {
  grid-column: 1 / -1;
  font-size: 0.875rem;
  color: var(--pn-label);
}

.passport-actions {
  margin-top: 1.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.passport-cover {
  padding: 2.25rem 2rem;
  background: var(--field-blue);
  color: var(--on-blue);
  border: 3px solid var(--pn-ink);
  box-shadow: 8px 8px 0 var(--pn-ink);
  display: grid;
  gap: 1.5rem;
}

.passport-tag {
  color: var(--on-blue-label);
}

.passport-book-title {
  font-size: clamp(1.75rem, 3vw, 2.35rem);
  color: var(--field-yellow);
}

.passport-stamps-preview {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.5rem;
}

.stamp-slot {
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border: 2px dashed var(--on-blue-label);
  font-family: var(--font-panel);
  font-size: 0.95rem;
  color: var(--on-blue-label);
}

.stamp-slot.is-lit {
  border-style: solid;
  border-color: var(--field-yellow);
  background: var(--field-yellow);
  color: var(--field-blue);
}

.passport-foot {
  color: var(--on-blue-label);
  border-top: 1px solid rgba(255, 255, 255, 0.25);
  padding-top: 0.9rem;
}

@media (max-width: 900px) {
  .passport-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
