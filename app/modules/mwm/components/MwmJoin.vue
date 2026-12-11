<script setup lang="ts">
import { EVENT } from '~/composables/useCountdown'
import { REVIEW_HOURS, SPRINT_NAME } from '~~/shared/mwm/schedule'
import MwmMakey from './MwmMakey.vue'
import { PASSPORT_LINK, REGISTER_LINK, SUBMIT_LINK, useMwmAccount } from '../composables/useMwmAccount'
import { useMwmWindows } from '../composables/useChallengeFeed'
import { useMwmConfig } from '../composables/useMwmConfig'

const { account, enabled } = useMwmAccount()
const windows = useMwmWindows()
const { chatUrl } = useMwmConfig()
</script>

<template>
  <section class="field field-blue mwm-join" aria-labelledby="join-title">
    <div class="wrap">
      <div class="hbox" data-reveal>
        <h2 id="join-title" class="display-2">Join the sprint</h2>
      </div>
      <p v-if="!enabled" class="mwm-join-soon" data-reveal>Registration opens soon.</p>
      <div class="mwm-join-cards">
        <article id="register" class="mwm-join-card" aria-labelledby="join-register-title">
          <MwmMakey scene="mwm-buddy" class="mwm-join-makey" />
          <div class="field-paper mwm-join-panel" data-reveal>
            <h3 id="join-register-title" class="mwm-join-h">Register</h3>
            <p v-if="account?.registered">You're in: passport <strong>{{ account.participant.passport_number }}</strong>.</p>
            <p v-else-if="windows?.registration === 'closed'">Registration has closed. Registered makers can sign in to see their passport.</p>
            <p v-else>Sign in with Google or an email code, add your details and get a maker passport. Free, and it covers every challenge.</p>
            <NuxtLink v-if="account?.registered" :to="PASSPORT_LINK" class="key mwm-join-go">Your passport<span class="mwm-join-arrow" aria-hidden="true">→</span></NuxtLink>
            <NuxtLink v-else :to="REGISTER_LINK" class="key key-red mwm-join-go">{{ windows?.registration === 'closed' ? 'Sign in' : 'Register' }}<span class="mwm-join-arrow" aria-hidden="true">→</span></NuxtLink>
          </div>
        </article>
        <article id="submit" class="mwm-join-card" aria-labelledby="join-submit-title">
          <MwmMakey scene="mwm-builddays" class="mwm-join-makey" />
          <div class="field-paper mwm-join-panel" data-reveal>
            <h3 id="join-submit-title" class="mwm-join-h">Submit a build</h3>
            <p>Link your build's public GitHub repository, pick the challenge week and invite one teammate if you’re building as a duo. A reviewer responds within {{ REVIEW_HOURS }} hours.</p>
            <NuxtLink :to="SUBMIT_LINK" class="key key-red mwm-join-go">{{ windows?.submissions === 'closed' ? 'View your entries' : 'Submit a build' }}<span class="mwm-join-arrow" aria-hidden="true">→</span></NuxtLink>
          </div>
        </article>
      </div>

      <div class="faire" data-reveal>
        <div class="faire-details">
          <h3 class="display-3 faire-title">{{ SPRINT_NAME }} leads into Maker Faire Kochi</h3>
          <p class="copy faire-text">
            <time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time>,
            {{ EVENT.venueLabel }}, {{ EVENT.place }}. {{ EVENT.admissionLabel }}.
          </p>
        </div>
        <div class="faire-keys">
          <a v-if="chatUrl" :href="chatUrl" class="key" target="_blank" rel="noopener">
            Join the community chat<span class="visually-hidden"> (opens in a new tab)</span>
          </a>
          <a href="/" class="key">Maker Faire Kochi home</a>
          <a href="/interestform" class="key">Interest</a>
          <a href="/volunteer" class="key">Volunteer</a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mwm-join { padding-block: clamp(3rem, 6vw, 5rem); }
.mwm-join .wrap { display: grid; gap: clamp(1.5rem, 4vw, 2.5rem); }
.mwm-join .display-2 { margin: 0; color: var(--on-blue-display); }
.mwm-join-soon { margin: 0; color: var(--on-blue); font-size: 1.125rem; }
.mwm-join-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 29rem), 1fr));
  gap: clamp(1rem, 3vw, 2rem);
}
/* Makey stands on the blue field beside the panel: only the panel is opaque, because the
   shared 3D canvas draws behind the page and an opaque card would hide him. */
.mwm-join-card {
  display: grid;
  grid-template-columns: minmax(6.5rem, 28%) minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
}
.mwm-join-card > .mwm-join-makey { width: 100%; }
.mwm-join-panel {
  position: relative;
  container-type: inline-size;
  align-self: stretch;
  padding: clamp(1rem, 2vw, 1.5rem);
  border: 0.125rem solid var(--pn-ink);
}
.mwm-join-card p {
  margin: 0.5rem 0 1.25rem;
  max-width: 46ch;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.mwm-join-h {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(var(--pn-d3), 9cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
}

.faire {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 27rem), 1fr));
  align-items: end;
  gap: 1rem clamp(1.5rem, 4vw, 3rem);
  padding-top: clamp(1rem, 3vw, 2rem);
  border-top: 0.125rem solid var(--on-blue-label);
}

.faire-details { container-type: inline-size; }
.faire-title {
  max-width: 27ch;
  color: var(--field-yellow);
  font-size: min(1.75rem, 7.5cqi);
  line-height: var(--lh-display);
}
.faire-text { margin-top: 0.6rem; color: var(--on-blue-label); }

.faire-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
}

.mwm-join-arrow { display: inline-block; }

@media (max-width: 23rem) {
  .mwm-join-card { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .mwm-join-card > .mwm-join-makey { max-width: 9rem; }
  .mwm-join-panel { justify-self: stretch; }
}
</style>

<style>
/* Motion (root state + reduced motion; the panel lift lives in MwmPage.vue): the action's arrow
   nudges ahead when its panel is hovered or the key is focused. */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-join .mwm-join-arrow { transition: translate 180ms var(--ease-out); }
  html[data-motion='running'] .mwm-join .mwm-join-go:focus-visible .mwm-join-arrow { translate: 0.3rem 0; }
  @media (hover: hover) {
    html[data-motion='running'] .mwm-join .mwm-join-panel:hover .mwm-join-arrow { translate: 0.3rem 0; }
  }
}
</style>
