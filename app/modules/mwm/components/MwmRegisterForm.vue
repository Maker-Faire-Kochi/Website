<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import MwmSprintNav from './MwmSprintNav.vue'
import MwmSteps from './MwmSteps.vue'
import { computed, defineAsyncComponent, watch } from 'vue'
import { KERALA_DISTRICTS } from '~~/shared/mwm/places'
import { BUILDATHON, DESIGNATIONS } from '~~/shared/mwm/types'
import { MAX_LEN, needsOrganisation } from '~~/shared/mwm/validate'
import { clerkAppearance } from '~/composables/useClerkLazy'
import InterestField from '~/modules/interest/components/InterestField.vue'
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { PASSPORT_LINK, REGISTER_LINK, SUBMIT_LINK, useMwmAccount } from '../composables/useMwmAccount'
import { setMwmMood, useMwmMood } from '../composables/useMwmMood'
import { useRegisterForm } from '../composables/useRegisterForm'

const { account, enabled, busy, errors: accountErrors, authBusy, authErrors, signInOpen, refresh, signIn, signOut } = useMwmAccount()
const { form, submitting, saved, errors, completeProfile, submit } = useRegisterForm()
const typing = useMwmMood()
const ClerkSignIn = defineAsyncComponent(() => import('@clerk/vue').then((clerk) => clerk.SignIn))
const ClerkSignUp = defineAsyncComponent(() => import('@clerk/vue').then((clerk) => clerk.SignUp))
// The query keeps the sign-up card mounted when Clerk changes its verification hash.
const signUpUrl = `${REGISTER_LINK}?account=sign-up#sign-up`
const route = useRoute()
const signingUp = computed(() => route.query.account === 'sign-up')
// 0 sign in, 1 your details, 2 passport issued.
const step = computed(() => !account.value ? 0 : account.value.registered && !completeProfile.value ? 2 : 1)
watch(signInOpen, (open) => { if (open) setMwmMood('wave') })
watch([accountErrors, authErrors], ([accountError, authError]) => {
  if (accountError.length || authError.length) setMwmMood('oops')
})
</script>

<template>
  <section id="register" class="at-shell" aria-labelledby="register-title">
    <header class="field field-yellow at-hero mwm-page-hero">
      <div class="wrap">
        <MwmSprintNav />
        <div class="at-hero-in">
          <div class="at-title-box">
            <h1 id="register-title" class="display at-title">Register</h1>
          </div>
          <div class="mwm-hero-side">
            <p class="lede at-lede">Free, and it takes a minute. Register once and join any challenge: you get a maker passport that collects a stamp for every accepted build.</p>
            <MwmMakey scene="mwm-buddy" class="mwm-hero-makey" />
          </div>
        </div>
      </div>
    </header>

    <div class="field field-paper at-body">
      <div class="wrap">
        <p v-if="!enabled" class="mwm-notice">Registration opens soon.</p>
        <template v-else>
          <MwmSteps :steps="['Sign in', 'Your details', 'Passport issued']" :current="step" label="Registration steps" />
          <div v-if="accountErrors.length || authErrors.length" class="at-errors" role="alert">
            <p v-for="error in [...accountErrors, ...authErrors]" :key="error">{{ error }}</p>
            <button v-if="accountErrors.length" type="button" class="key" :disabled="busy" @click="refresh">Refresh</button>
          </div>

          <div v-if="account?.registered && !completeProfile" class="mwm-issued">
            <div class="field-blue at-thanks mwm-passport-card">
              <p class="mwm-issued-stamp" aria-hidden="true">Issued</p>
              <p class="label">Maker passport</p>
              <h2 class="thanks-title mwm-passport-name">{{ account.participant.name }}</h2>
              <p class="mwm-passport-no">{{ account.participant.passport_number }}</p>
              <p>@{{ account.participant.handle }} · {{ account.participant.city }}</p>
            <ul v-if="account.rewards.rewards.length" aria-label="Rewards earned">
              <li v-for="reward in account.rewards.rewards" :key="reward.reward + ('week' in reward ? reward.week : '')">
                <template v-if="'week' in reward">Week {{ reward.week }} sticker</template>
                <template v-else>{{ reward.reward }}</template>
              </li>
            </ul>
            <div class="mwm-keys">
              <NuxtLink :to="PASSPORT_LINK" class="key">Your passport</NuxtLink>
              <NuxtLink :to="SUBMIT_LINK" class="key">Submit a build</NuxtLink>
              <button type="button" class="key" :disabled="authBusy" @click="signOut">Sign out</button>
            </div>
            </div>
            <MwmMakey scene="mwm-stamp" class="mwm-issued-makey" />
          </div>

          <div v-else-if="!account" id="sign-up" class="mwm-anchor mwm-sign-in" @input="typing">
            <p v-if="busy" class="mwm-notice" role="status">Checking your account…</p>
            <template v-else>
              <p class="mwm-notice">Sign in with Google or a code sent to your email to register.</p>
              <ClientOnly>
                <ClerkSignUp
                  v-if="signInOpen && signingUp"
                  routing="hash"
                  oauth-flow="popup"
                  :sign-in-url="REGISTER_LINK"
                  :fallback-redirect-url="REGISTER_LINK"
                  :sign-in-fallback-redirect-url="REGISTER_LINK"
                  :appearance="clerkAppearance"
                />
                <ClerkSignIn
                  v-else-if="signInOpen"
                  routing="hash"
                  oauth-flow="popup"
                  with-sign-up
                  :sign-up-url="signUpUrl"
                  :fallback-redirect-url="REGISTER_LINK"
                  :sign-up-fallback-redirect-url="REGISTER_LINK"
                  :appearance="clerkAppearance"
                />
              </ClientOnly>
              <button v-if="!signInOpen" class="key key-red" type="button" :disabled="authBusy" @click="signIn">
                {{ authBusy ? 'Loading sign-in…' : 'Sign in' }}
              </button>
            </template>
          </div>

          <p v-else-if="saved" class="mwm-notice" role="status">Registration saved.</p>
          <p v-else-if="!account.email" class="mwm-notice" role="status">Verify your email in Clerk before registering, then sign in again.</p>
          <form v-if="completeProfile || (account?.email && !account.registered && !saved)"
            novalidate data-clarity-mask="true" @input="typing" @submit.prevent="submit">
            <div class="at-hp" aria-hidden="true">
              <label for="reg-website">Website</label>
              <input id="reg-website" v-model="form.website" type="text" tabindex="-1" autocomplete="off" />
            </div>

            <InterestSection :title="completeProfile ? 'Complete your profile' : '1. About you'">
              <MwmMakey scene="mwm-buddy" small class="mwm-form-buddy" />
              <div class="mwm-buddy-fields">
                <InterestField v-if="!completeProfile" label="Name" required html-for="reg-name">
                  <input id="reg-name" v-model="form.name" :maxlength="MAX_LEN.name" class="at-input" autocomplete="name" required />
                </InterestField>
                <InterestField v-if="!completeProfile" label="Email address" html-for="reg-email" hint="From your sign-in.">
                  <input id="reg-email" :value="account?.email" class="at-input" type="email" readonly />
                </InterestField>
                <InterestField label="Designation" required html-for="reg-designation">
                  <select id="reg-designation" v-model="form.designation" class="at-input" required>
                    <option value="" disabled>Choose a designation</option>
                    <option v-for="value in DESIGNATIONS" :key="value" :value="value">{{ value[0]!.toUpperCase() + value.slice(1) }}</option>
                  </select>
                </InterestField>
                <InterestField v-if="form.designation === 'other'" label="Other designation" required html-for="reg-designation-other">
                  <input id="reg-designation-other" v-model="form.designation_other" :maxlength="MAX_LEN.designationOther" class="at-input" required />
                </InterestField>
                <InterestField label="Organisation" :required="needsOrganisation(form.designation)" html-for="reg-organisation" hint="College, school or company name.">
                  <input id="reg-organisation" v-model="form.organisation" :maxlength="MAX_LEN.organisation"
                    :required="needsOrganisation(form.designation)" class="at-input" autocomplete="organization" />
                </InterestField>
                <InterestField label="WhatsApp phone" html-for="reg-phone" hint="Optional. Only you and the organizers can see this.">
                  <input id="reg-phone" v-model="form.phone" :maxlength="MAX_LEN.phone" class="at-input" type="tel" autocomplete="tel" />
                </InterestField>
                <InterestField label="City" required html-for="reg-city">
                  <input id="reg-city" v-model="form.city" :maxlength="MAX_LEN.short" class="at-input" autocomplete="address-level2" required />
                </InterestField>
                <InterestField label="District" required html-for="reg-district">
                  <select id="reg-district" v-model="form.district" class="at-input" required>
                    <option value="" disabled>Choose a district</option>
                    <option v-for="district in KERALA_DISTRICTS" :key="district">{{ district }}</option>
                  </select>
                </InterestField>
                <InterestField v-if="!completeProfile" label="GitHub username" hint="Optional." html-for="reg-github">
                  <input id="reg-github" v-model="form.github_username" :maxlength="MAX_LEN.github" class="at-input" autocapitalize="none" spellcheck="false" />
                </InterestField>
              </div>
            </InterestSection>

            <InterestSection :title="completeProfile ? 'Build-a-thon' : '2. Build-a-thon'" subtitle="Will you come to the in-person build days?">
              <fieldset class="mwm-fieldset">
                <legend class="at-legend">Where will you build? <span class="at-req" aria-hidden="true">*</span></legend>
                <div class="at-choices">
                  <label v-for="o in BUILDATHON" :key="o.value" class="at-choice">
                    <input v-model="form.buildathon" type="radio" name="reg-buildathon" :value="o.value" required />
                    <span>{{ o.label }}</span>
                  </label>
                </div>
              </fieldset>
            </InterestSection>

            <InterestSection v-if="!completeProfile" title="3. Age and consent">
              <fieldset class="mwm-fieldset">
                <legend class="visually-hidden">Age and consent</legend>
                <div class="at-choices one-col">
                  <label class="at-choice">
                    <input v-model="form.under18" type="checkbox" name="under18" />
                    <span>I am under 18</span>
                  </label>
                  <label v-if="form.under18" class="at-choice">
                    <input v-model="form.guardian_consent" type="checkbox" required />
                    <span>My parent or guardian agrees to let me take part <span class="at-req" aria-hidden="true">*</span></span>
                  </label>
                  <p v-if="form.under18" class="at-legend-hint">Your passport and builds stay off the public listing if you are under 18.</p>
                  <label v-else class="at-choice">
                    <input v-model="form.public_listing_consent" type="checkbox" />
                    <span>You may show my passport publicly and include me in the district map count. I can choose which builds to list when I submit them.</span>
                  </label>
                  <label class="at-choice">
                    <input v-model="form.map_count_consent" type="checkbox" />
                    <span>You may include me in the anonymous count for my district.</span>
                  </label>
                  <label class="at-choice">
                    <input v-model="form.feature_consent" type="checkbox" />
                    <span>You may feature my participation at Maker Faire Kochi.</span>
                  </label>
                </div>
              </fieldset>
            </InterestSection>

            <div class="at-end">
              <div class="at-end-col">
                <div v-if="errors.length" class="at-errors" role="alert">
                  <p v-for="error in errors" :key="error">{{ error }}</p>
                </div>
                <button class="key key-red at-submit" type="submit" :disabled="submitting">
                  {{ completeProfile ? (submitting ? 'Saving…' : 'Save profile') : (submitting ? 'Registering…' : 'Register') }}
                </button>
              </div>
            </div>
          </form>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped src="../../interest/components/form-sheet.css"></style>
<style>
/* Unscoped: a scoped :global() would drop the descendant half (see CLAUDE.md). */
html:is([data-motion='paused'], [data-motion='reduced']) .mwm-issued-stamp { animation: none; }
</style>
<style scoped src="./mwm-form.css"></style>
<style scoped>
.mwm-page-hero .wrap { display: grid; gap: clamp(1.5rem, 4vw, 2.5rem); }
/* Makey stands beside the lede at a fixed size, so the title keeps the first screen. */
.mwm-hero-side { display: flex; align-items: flex-end; gap: clamp(1rem, 3vw, 2rem); }
.mwm-hero-side .at-lede { flex: 1 1 18rem; min-width: 0; }
.mwm-hero-makey { flex: 0 0 auto; width: clamp(8rem, 13vw, 12.5rem) !important; }

/* The issued passport: the blue card, and Makey stamping it beside. */
.mwm-issued {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(1rem, 4vw, 3rem);
  margin-top: clamp(1.5rem, 4vw, 3rem);
}
.mwm-issued .at-thanks { position: relative; margin-top: 0; }
/* An auto column has no width of its own for the slot's percentage width to resolve against. */
.mwm-issued-makey { width: clamp(13rem, 24vw, 22rem) !important; }
.mwm-passport-card .label { margin: 0; color: var(--on-blue); letter-spacing: 0.08em; }
.mwm-passport-card .mwm-passport-name { margin-top: 0.5rem; }
.mwm-passport-card .mwm-passport-no {
  margin: 0.75rem 0 0;
  font-family: var(--font-panel);
  font-size: min(var(--pn-d3), 7cqi);
  letter-spacing: 0.04em;
  color: var(--field-yellow);
}
.mwm-passport-card .mwm-passport-no + p { margin-top: 0.5rem; }

/* A rubber-stamp "ISSUED" pressed onto the card once, as it appears. */
.mwm-issued-stamp {
  position: absolute;
  top: clamp(1rem, 3vw, 2rem);
  right: clamp(1rem, 3vw, 2rem);
  margin: 0 !important;
  padding: 0.35rem 0.8rem;
  font-family: var(--font-panel);
  font-size: 1.125rem !important;
  line-height: 1 !important;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--field-yellow);
  border: 3px solid var(--field-yellow);
  transform: rotate(-8deg);
  animation: mwm-press 520ms cubic-bezier(0.2, 0.9, 0.3, 1.25) 350ms both;
}
@keyframes mwm-press {
  from { opacity: 0; transform: rotate(-8deg) scale(2.2); }
  60% { opacity: 1; transform: rotate(-8deg) scale(0.92); }
  to { opacity: 1; transform: rotate(-8deg) scale(1); }
}
@media (prefers-reduced-motion: reduce) { .mwm-issued-stamp { animation: none; } }

@media (max-width: 600px) {
  .mwm-issued-stamp { position: static; display: inline-block; margin: 0 0 1rem !important; }
}

@media (max-width: 900px) {
  .mwm-hero-side { flex-wrap: wrap; }
  .mwm-hero-makey { width: min(11rem, 40vw) !important; margin-inline: auto; }
  .mwm-issued { grid-template-columns: minmax(0, 1fr); }
  .mwm-issued-makey { justify-self: center; order: -1; width: min(16rem, 60vw) !important; }
}

@media (min-width: 901px) and (min-height: 521px) {
  .at-shell :deep(.at-section:has(.mwm-form-buddy)) {
    grid-template-rows: auto 1fr;
    row-gap: 0.5rem;
  }

  .at-shell :deep(.at-section:has(.mwm-form-buddy) > .at-section-head) {
    grid-area: 1 / 1;
    position: static;
  }

  .at-shell :deep(.at-section-body:has(> .mwm-form-buddy)) {
    display: contents;
  }

  .mwm-form-buddy { grid-area: 2 / 1; }
  .mwm-buddy-fields { grid-area: 1 / 2 / span 2; min-width: 0; }
}
</style>
