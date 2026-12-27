<script setup lang="ts">
import { CLAIM_NOTE, currentPhase, REWARDS, sprintDates, TOP_PRIZE } from '~~/shared/mwm/schedule'
import MwmSwag from '~/modules/mwm/components/MwmSwag.vue'

/**
 * Make with Makey on the homepage: the free online build sprint before the
 * Faire, sold on its swag. One yellow screen between Take part and When, no
 * scene: the checkpoint track is flat SVG (MwmSwag), so no text sits on a
 * moving frame. The rise-in comes from the page's own reveal (pages/index.vue).
 *
 * The "which week" line depends on the clock, so it is empty on the server and
 * on the first client render, and only filled after mount: no hydration mismatch.
 * Its line height is reserved, so filling it moves nothing.
 */
const sprint = useMwmSprint()
const live = ref('')
onMounted(() => {
  const phase = currentPhase(new Date(), sprint.value)
  if (phase.kind === 'before') live.value = phase.next.opens ? `The warm-up opens ${phase.next.opensLabel}` : 'The warm-up opens soon'
  else if (phase.kind === 'week') live.value = phase.week.id === 0 ? 'The warm-up week is open' : `Week ${phase.week.id} is open`
})
</script>

<template>
  <section id="makewithmakey" class="field field-yellow screen" aria-labelledby="mwm-home-title">
    <div class="wrap mwm-home">
      <div class="mwm-home-head">
        <div class="mwm-home-title-box">
          <p class="label mwm-home-kicker">Make with Makey · {{ sprintDates(sprint) }}</p>
          <h2 id="mwm-home-title" class="display mwm-home-title">Build now.<br>Earn swag.</h2>
        </div>
        <div class="mwm-home-intro">
          <p class="lede mwm-home-lede">
            Make with Makey is a free four-week online build sprint before the Faire. Each accepted
            build earns the next piece of swag, and the best builds are shown at Maker Faire Kochi.
          </p>
          <p class="mwm-home-live">{{ live }}</p>
        </div>
      </div>

      <ol class="mwm-track" aria-label="Swag checkpoints">
        <li v-for="(r, i) in REWARDS" :key="r.swag" class="mwm-stop" :style="{ '--stop-i': i }">
          <span class="mwm-stop-mark">
            <span class="mwm-stop-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="label mwm-stop-step">{{ r.step }}</span>
          </span>
          <MwmSwag :kind="r.swag" class="mwm-stop-art" />
          <h3 class="mwm-stop-short">{{ r.short }}</h3>
          <p class="mwm-stop-detail">{{ r.detail }}</p>
        </li>
      </ol>

      <div class="mwm-home-foot">
        <div class="mwm-home-notes">
          <p class="mwm-home-prize"><strong>Top projects win a {{ TOP_PRIZE.reward }}.</strong> {{ TOP_PRIZE.selection }}</p>
          <p class="mwm-home-note">{{ CLAIM_NOTE }}</p>
        </div>
        <div class="mwm-home-keys">
          <a href="/makewithmakey/register" class="key key-red">Join the sprint</a>
          <a href="/makewithmakey#rewards" class="key">See all rewards</a>
          <a href="/makewithmakey/events" class="key">Events near you</a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mwm-home-head {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  column-gap: clamp(2rem, 5vw, 5rem);
  align-items: end;
}

/* Sized to its column, not the screen: "BUILD NOW." / "EARN SWAG." are about 9em each. */
.mwm-home-title-box {
  container-type: inline-size;
}

.mwm-home-kicker {
  margin-bottom: 1rem;
  color: var(--pn-ink);
}

.mwm-home-title {
  font-size: min(6.5rem, 10.5cqi);
  text-wrap: nowrap;
}

.mwm-home-lede {
  color: var(--field-blue);
}

/* Reserved height: the line fills in after mount without moving anything. */
.mwm-home-live {
  min-height: 1.5em;
  margin-top: 0.75rem;
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 0.875rem;
  line-height: 1.5;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-red-cta);
}

/* The checkpoint track: numbered stops joined by one blue line. */
.mwm-track {
  --stop-n: 2.25rem;
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.5rem clamp(1rem, 2.5vw, 2.5rem);
  margin: clamp(2.5rem, 5vw, 4rem) 0 0;
  padding: 0;
  list-style: none;
}

.mwm-track::before {
  content: '';
  position: absolute;
  top: calc(var(--stop-n) / 2 - 1.5px);
  left: calc(var(--stop-n) / 2);
  right: 0;
  height: 3px;
  background: var(--field-blue);
}

.mwm-stop {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
  min-width: 0;
}

.mwm-stop-n {
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: var(--stop-n);
  height: var(--stop-n);
  border: 3px solid var(--field-blue);
  border-radius: 50%;
  background: var(--field-yellow);
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 0.8125rem;
  color: var(--field-blue);
}

.mwm-stop-art {
  width: min(7rem, 100%);
  margin-top: 0.5rem;
}

/* The step name sits on the line beside its number, on a yellow ground so the line stops short of it. */
.mwm-stop-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  max-width: 100%;
  padding-right: 0.5rem;
  background: var(--field-yellow);
}

.mwm-stop-step {
  color: var(--pn-ink);
  overflow-wrap: anywhere;
}

.mwm-stop-short {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: clamp(1.1rem, 1.6vw, 1.5rem);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--field-blue);
  overflow-wrap: anywhere;
}

.mwm-stop-detail {
  margin: 0;
  font-family: var(--font-readout);
  font-size: 1rem;
  line-height: 1.45;
  color: var(--pn-ink);
  overflow-wrap: anywhere;
}

.mwm-home-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem 3rem;
  margin-top: clamp(2rem, 4vw, 3rem);
  padding-top: 1.25rem;
  border-top: 2px solid var(--field-blue);
}

.mwm-home-notes { display: grid; gap: 0.5rem; min-width: 0; }
.mwm-home-prize { margin: 0; max-width: 60ch; color: var(--field-blue); }
.mwm-home-note {
  flex: 1 1 22rem;
  max-width: 56ch;
  font-family: var(--font-readout);
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--pn-ink);
}

.mwm-home-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.mwm-home-keys .key:not(.key-red) {
  color: var(--field-blue);
}

@media (max-width: 900px) {
  .mwm-home-head {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 1.25rem;
  }
}

/* Phones: two stops a row; the joining line gives way to a rule over each stop. */
@media (max-width: 640px) {
  .mwm-track {
    --stop-n: 2rem;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.75rem 1rem;
    margin-top: 2rem;
  }

  .mwm-track::before {
    display: none;
  }

  .mwm-stop {
    padding-top: 0.75rem;
    border-top: 3px solid var(--field-blue);
  }

  .mwm-stop-art {
    width: min(3.75rem, 100%);
  }

  .mwm-track { gap: 1.25rem 1rem; margin-top: 1.5rem; }

  /* The page is a long story on a phone: the how-to-earn lines and the claim note live on the
     landing's #swag; here they stay for screen readers only. */
  .mwm-stop-detail,
  .mwm-home-note {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .mwm-home-keys {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
  }
}
</style>

<style>
/*
 * When the checkpoint row rises in (the page's own .reveal / .is-in), each stop follows in turn
 * and its swag is slapped down like a sticker. Only under running motion; the page never adds
 * .reveal when paused or reduced, and no JS means no .reveal at all.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-track.reveal:not(.is-in) .mwm-stop { opacity: 0; }
  html[data-motion='running'] .mwm-track.reveal.is-in .mwm-stop {
    animation: mwm-home-stop 560ms var(--ease-out) calc(var(--stop-i, 0) * 150ms + 120ms) backwards;
  }
  html[data-motion='running'] .mwm-track.reveal.is-in .mwm-stop-art {
    animation: mwm-home-slap 620ms var(--ease-out) calc(var(--stop-i, 0) * 150ms + 260ms) backwards;
  }
}

@keyframes mwm-home-stop {
  from { opacity: 0; transform: translateY(1rem); }
  to { opacity: 1; transform: none; }
}

@keyframes mwm-home-slap {
  0% { opacity: 0; transform: translateY(-1.5rem) rotate(-14deg) scale(1.25); }
  55% { opacity: 1; transform: translateY(0) rotate(2deg) scale(0.96); }
  78% { transform: rotate(-1deg) scale(1.01); }
  100% { opacity: 1; transform: none; }
}
</style>
