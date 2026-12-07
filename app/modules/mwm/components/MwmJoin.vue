<script setup lang="ts">
/**
 * The landing's way in: register and submit live on their own pages
 * (/makewithmakey/register, /submit). The ids keep old #register / #submit
 * links landing here.
 */
import MwmMakey from './MwmMakey.vue'
import { PASSPORT_LINK, REGISTER_LINK, SUBMIT_LINK, useMwmAccount } from '../composables/useMwmAccount'

const { account, enabled } = useMwmAccount()
</script>

<template>
  <section class="field field-blue mwm-join" aria-labelledby="join-title">
    <div class="wrap">
      <div class="hbox">
        <h2 id="join-title" class="display-2">Join the sprint</h2>
      </div>
      <p v-if="!enabled" class="mwm-join-soon">Registration opens soon.</p>
      <div class="mwm-join-cards">
        <article id="register" class="mwm-join-card">
          <MwmMakey scene="mwm-stamp" class="mwm-join-makey" />
          <div class="mwm-join-panel">
            <h3 class="mwm-join-h">Register</h3>
            <p v-if="account?.registered">You're in: passport <strong>{{ account.participant.passport_number }}</strong>.</p>
            <p v-else>Sign in with Google or an email code, add your details and get a maker passport. Free, and it covers every challenge.</p>
            <NuxtLink v-if="account?.registered" :to="PASSPORT_LINK" class="key">Your passport</NuxtLink>
            <NuxtLink v-else :to="REGISTER_LINK" class="key key-red">Register</NuxtLink>
          </div>
        </article>
        <article id="submit" class="mwm-join-card">
          <MwmMakey scene="mwm-builddays" class="mwm-join-makey" />
          <div class="mwm-join-panel">
            <h3 class="mwm-join-h">Submit a build</h3>
            <p>Link your build's public GitHub repository, pick the challenge week and invite up to three teammates. A reviewer answers within 72 hours.</p>
            <NuxtLink :to="SUBMIT_LINK" class="key key-red">Submit a build</NuxtLink>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mwm-join { padding-block: clamp(3.5rem, 8vw, 6rem); }
.mwm-join .wrap { display: grid; gap: clamp(1.5rem, 4vw, 2.5rem); }
.mwm-join .display-2 { margin: 0; color: var(--on-blue-display); }
.mwm-join-soon { margin: 0; color: var(--on-blue); font-size: 1.125rem; }
.mwm-join-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
  gap: clamp(1rem, 3vw, 2rem);
}
/* Makey stands on the blue field beside the panel: only the panel is opaque, because the
   shared 3D canvas draws behind the page and an opaque card would hide him. */
.mwm-join-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: end;
  gap: 0.5rem 0;
}
.mwm-join-makey { width: clamp(9rem, 13vw, 13rem) !important; margin-right: -1.5rem; position: relative; z-index: 1; }
.mwm-join-panel {
  container-type: inline-size;
  align-self: stretch;
  padding: clamp(1.25rem, 3vw, 2rem);
  color: var(--pn-ink);
  background: var(--pn-paper, var(--color-white));
  border: 2px solid var(--pn-ink);
}
.mwm-join-card p { margin: 0.5rem 0 1.25rem; max-width: 46ch; line-height: 1.55; }
.mwm-join-h {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(var(--pn-d3), 9cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
}
@media (max-width: 600px) {
  .mwm-join-card { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .mwm-join-makey { width: min(9rem, 45vw) !important; margin: 0 0 -0.75rem; }
  .mwm-join-panel { justify-self: stretch; }
}
</style>
