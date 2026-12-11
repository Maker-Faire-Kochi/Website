<script setup lang="ts">
/**
 * The rewards, up front: each checkpoint and the real swag it earns, drawn. Facts come from
 * `REWARDS` and `CLAIM_NOTE` in the schedule, so the passport, guide and this never disagree.
 */
import { CLAIM_NOTE, REWARDS, TOP_PRIZE } from '~~/shared/mwm/schedule'
import { REGISTER_LINK } from '../composables/useMwmAccount'
import MwmSwag from './MwmSwag.vue'

/** A word joiner after each hyphen keeps "T-shirt" on one line in the display face. */
const keepHyphen = (s: string) => s.replace(/-/g, '-\u2060')
</script>

<template>
  <section id="swag" class="field field-paper swag-section" aria-labelledby="swag-title">
    <div class="wrap">
      <div class="swag-head">
        <div class="hbox" data-reveal><h2 id="swag-title" class="display-2">Earn real swag</h2></div>
        <p class="copy swag-lede" data-reveal>Each accepted challenge build moves you one step up the ladder, from a sticker to the Finisher T-shirt. Collect all four.</p>
      </div>

      <ol class="track" role="list" data-reveal="effect" data-reveal-stagger>
        <li v-for="(r, i) in REWARDS" :key="r.milestone" class="checkpoint" :class="`is-${r.swag}`" data-reveal :style="{ '--reveal-i': i }">
          <div class="art"><MwmSwag :kind="r.swag" /></div>
          <p class="step"><span class="step-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span> {{ r.step }}</p>
          <h3 class="reward">{{ keepHyphen(r.short) }}</h3>
          <p class="milestone">{{ r.detail }}</p>
        </li>
      </ol>

      <div class="top-prize" data-reveal>
        <div class="prize-art"><MwmSwag :kind="TOP_PRIZE.swag" /></div>
        <div class="prize-copy">
          <p class="step"><span class="step-n" aria-hidden="true">★</span> Top projects</p>
          <h3 class="reward">{{ TOP_PRIZE.reward }}</h3>
          <p class="prize-text">{{ TOP_PRIZE.text }}</p>
        </div>
      </div>

      <div class="swag-foot" data-reveal>
        <p class="claim"><strong>How you get it:</strong> {{ CLAIM_NOTE }}</p>
        <div class="swag-keys">
          <NuxtLink :to="REGISTER_LINK" class="key key-red">Start collecting</NuxtLink>
          <NuxtLink to="#passport" class="key">See your passport</NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.swag-section { padding-block: clamp(2.75rem, 6vw, 5.5rem); }
.swag-head { display: grid; gap: 0.75rem; max-width: 46rem; }
.swag-lede { margin: 0; }

.track {
  --cols: 4;
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: clamp(1rem, 2.5vw, 2rem);
  margin: clamp(1.75rem, 4vw, 3rem) 0 0;
  padding: 0;
  list-style: none;
}

/* The route line joining the checkpoints, behind the cards. */
.track::before {
  content: '';
  position: absolute;
  inset-inline: 6%;
  top: calc(var(--art) / 2);
  border-top: 0.1875rem dashed var(--pn-ink);
  --art: clamp(6rem, 12vw, 9rem);
}

.checkpoint {
  --art: clamp(6rem, 12vw, 9rem);
  position: relative;
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 0.4rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.art {
  display: grid;
  place-items: center;
  width: var(--art);
  height: var(--art);
  padding: 0.6rem;
  border: 0.125rem solid var(--pn-ink);
  border-radius: 50%;
  background: var(--color-white);
}

.step {
  margin: 0.5rem 0 0;
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--field-blue);
}

.step-n { font-family: var(--font-panel); font-size: 1.25rem; letter-spacing: 0; }

.reward {
  margin: 0;
  font-family: var(--font-panel);
  font-size: clamp(1.15rem, 1.8vw, 1.5rem);
  font-weight: 400;
  line-height: var(--lh-display);
  text-transform: uppercase;
}

.milestone { margin: 0; color: var(--pn-label); }

.swag-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin-top: clamp(1.75rem, 4vw, 3rem);
  padding: 1rem 1.25rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--field-yellow);
  box-shadow: 0.4rem 0.4rem 0 var(--pn-ink);
}

.claim { margin: 0; max-width: 52ch; }

.top-prize {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: clamp(1rem, 3vw, 2rem);
  margin-top: clamp(1.75rem, 4vw, 3rem);
  padding: clamp(1rem, 3vw, 1.75rem);
  border: 0.125rem solid var(--pn-ink);
  background: var(--field-blue);
  color: var(--color-white);
  box-shadow: 0.4rem 0.4rem 0 var(--pn-ink);
}
.prize-art { width: clamp(5rem, 10vw, 7.5rem); padding: 0.4rem; border: 0.125rem solid var(--pn-ink); border-radius: 50%; background: var(--field-yellow); }
.prize-copy { display: grid; gap: 0.35rem; min-width: 0; overflow-wrap: anywhere; }
.top-prize .step { margin: 0; color: var(--field-yellow); }
.top-prize .reward { color: var(--color-white); font-size: clamp(1.4rem, 3vw, 2.25rem); }
.prize-text { margin: 0; max-width: 52ch; color: var(--color-white); }
.swag-keys { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; }

@media (max-width: 52rem) {
  .track { --cols: 2; row-gap: 2rem; }
  .track::before { display: none; }
}

@media (max-width: 22rem) {
  .track { --cols: 1; }
  .top-prize { grid-template-columns: minmax(0, 1fr); }
}
</style>


<style>
/*
 * Entrance (landing reveal): the dashed route draws left to right, then each piece of swag is
 * slapped down onto its disc like a sticker, one after another, and the Pico band slides in.
 * Transform and opacity only. Pause, reduced motion and no JS show everything in place.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .swag-section .track[data-reveal-state='pending']::before { transform: scaleX(0); }
  html[data-motion='running'] .swag-section .track[data-reveal-state='entered']::before {
    transform-origin: left center;
    animation: swag-route 1100ms var(--ease-out) backwards;
  }
  html[data-motion='running'] .swag-section .checkpoint[data-reveal-state='pending'] .mwm-swag { opacity: 0; }
  html[data-motion='running'] .swag-section .checkpoint[data-reveal-state='entered'] .mwm-swag {
    animation: swag-slap 620ms var(--ease-out) calc(var(--reveal-i, 0) * 180ms + 160ms) backwards;
  }
  html[data-motion='running'] .swag-section .checkpoint[data-reveal-state='entered'] .art {
    animation: swag-thud 620ms var(--ease-out) calc(var(--reveal-i, 0) * 180ms + 160ms) backwards;
  }
  html[data-motion='running'] .swag-section .top-prize[data-reveal-state='entered'] .prize-art .mwm-swag {
    animation: swag-pico 900ms var(--ease-out) 200ms backwards;
  }
}

@keyframes swag-route {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

/* Lifted, tilted and large, then pressed flat with a little settle: a sticker smacked down. */
@keyframes swag-slap {
  0% { opacity: 0; transform: translateY(-1.75rem) rotate(-16deg) scale(1.3); }
  55% { opacity: 1; transform: translateY(0) rotate(2deg) scale(0.96); }
  78% { transform: rotate(-1deg) scale(1.01); }
  100% { opacity: 1; transform: none; }
}

/* The disc takes the hit: a short dip as the piece lands. */
@keyframes swag-thud {
  0%, 50% { transform: none; }
  62% { transform: translateY(0.15rem) scale(0.985); }
  100% { transform: none; }
}

/* The Pico swings up off the bench into place. */
@keyframes swag-pico {
  from { opacity: 0; transform: translateY(1.5rem) rotate(18deg); }
  to { opacity: 1; transform: none; }
}
</style>
