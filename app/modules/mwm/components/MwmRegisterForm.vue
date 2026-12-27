<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import MwmPhotoUpload from './MwmPhotoUpload.vue'
import MwmSteps, { MwmFormSections } from './MwmSteps.vue'
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import LoadingSkeleton from '~/components/LoadingSkeleton.vue'
import { KERALA_DISTRICTS } from '~~/shared/mwm/places'
import { finalLabel, REGISTRATION_OPENS, istDay } from '~~/shared/mwm/schedule'
import { BUILDATHON, DESIGNATIONS } from '~~/shared/mwm/types'
import { MAX_LEN, needsOrganisation } from '~~/shared/mwm/validate'
import { clerkAppearance } from '~/composables/useClerkLazy'
import InterestField from '~/modules/interest/components/InterestField.vue'
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { PASSPORT_LINK, REGISTER_LINK, SUBMIT_LINK, useMwmAccount } from '../composables/useMwmAccount'
import { useChallengeFeed, useMwmWindows } from '../composables/useChallengeFeed'
import { setMwmMood, useMwmMood } from '../composables/useMwmMood'
import { useRegisterForm } from '../composables/useRegisterForm'

const sprint = useMwmSprint()

const { account, enabled, busy, errors: accountErrors, authBusy, authErrors, signInOpen, refresh, signIn, signOut } = useMwmAccount()
const { form, submitting, saved, errors, validationErrors, completeProfile, submit } = useRegisterForm()
const windows = useMwmWindows()
const { pending: scheduleLoading, refresh: refreshSchedule } = useChallengeFeed()
const registration = computed(() => windows.value?.registration)
const typing = useMwmMood()
const ClerkSignIn = defineAsyncComponent(() => import('@clerk/vue').then((clerk) => clerk.SignIn))
const ClerkSignUp = defineAsyncComponent(() => import('@clerk/vue').then((clerk) => clerk.SignUp))
// The query keeps the sign-up card mounted when Clerk changes its verification hash.
const signUpUrl = `${REGISTER_LINK}?account=sign-up#sign-up`
const route = useRoute()
const signingUp = computed(() => route.query.account === 'sign-up')
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })

// 0 sign in, 1 your details, 2 passport issued.
const step = computed(() => !account.value ? 0 : account.value.registered && !completeProfile.value ? 2 : 1)
const accountRetry = ref<'error' | 'saved' | null>(null)
const authHeading = ref<HTMLHeadingElement | null>(null)
const detailsForm = ref<{ form: HTMLFormElement | null } | null>(null)
const issuedHeading = ref<HTMLHeadingElement | null>(null)
const { state: motion } = useMotion()
const issuing = ref(false)
let openedSignIn = false

// Offer the optional photo once, when the passport is issued without one. Skipping hides it.
const offerPhoto = ref<boolean | null>(null)
watch(step, (current) => {
  if (current === 2 && offerPhoto.value === null && account.value?.registered) offerPhoto.value = !account.value.hasPhoto
}, { immediate: true })

watch(issuedHeading, heading => { issuing.value = !!heading && motion.value === 'running' })
watch(motion, value => { if (value !== 'running') issuing.value = false })

watch(signInOpen, (open) => {
  if (!open) return
  openedSignIn = true
  setMwmMood('wave')
  authHeading.value?.focus()
}, { flush: 'post' })
watch(step, (current, previous) => {
  if (current === 1 && previous === 0 && openedSignIn) detailsForm.value?.form?.focus()
  if (current === 2 && (previous === 1 || openedSignIn)) issuedHeading.value?.focus()
  openedSignIn = false
}, { flush: 'post' })
watch([accountErrors, authErrors], ([accountError, authError]) => {
  if (accountError.length || authError.length) setMwmMood('oops')
})

async function retryAccount(source: 'error' | 'saved') {
  accountRetry.value = source
  try {
    await refresh()
  } finally {
    accountRetry.value = null
  }
}

// Present the shared validator's messages without reimplementing its rules.
const validationFields: [RegExp, string][] = [
  [/^Name /, 'reg-name'],
  [/^Choose a designation$/, 'reg-designation'],
  [/^Other designation /, 'reg-designation-other'],
  [/^Organisation /, 'reg-organisation'],
  [/^City /, 'reg-city'],
  [/^Choose a district/, 'reg-district'],
  [/^Enter a valid WhatsApp/, 'reg-phone'],
  [/^Enter a valid GitHub/, 'reg-github'],
  [/^Choose a build-a-thon/, 'reg-buildathon'],
  [/^Under-18s need /, 'reg-guardian'],
]
const requiredMessages: Record<string, string> = {
  'Name must be at least 1 characters': 'Enter your name.',
  'City must be at least 1 characters': 'Enter your city.',
  'Organisation must be at least 1 characters': 'Enter your organisation.',
  'Other designation must be at least 1 characters': 'Describe your designation.',
}
const feedback = computed(() => {
  const fields: Record<string, string> = {}
  const general = [...errors.value]
  for (const message of validationErrors.value) {
    const match = validationFields.find(([pattern]) => pattern.test(message))
    if (match) fields[match[1]] = requiredMessages[message] ?? message
    else general.push(message)
  }
  return { fields, general }
})

function fieldA11y(id: string, hasHint = false) {
  const invalid = !!feedback.value.fields[id]
  const descriptions = [invalid && `${id}-error`, hasHint && `${id}-hint`].filter(Boolean)
  return {
    'aria-invalid': invalid || undefined,
    'aria-describedby': descriptions.join(' ') || undefined,
  }
}

async function submitRegistration() {
  if (!completeProfile.value && registration.value !== 'open') return
  await submit()
  await nextTick()
  detailsForm.value?.form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
</script>

<template>
  <section id="register" class="at-shell register-sheet" aria-labelledby="register-title">
    <header class="field field-yellow register-hero">
      <div class="wrap">
        <div class="register-hero-grid">
          <div class="register-hero-copy">
            <NuxtLink to="/makewithmakey" class="register-back"><span aria-hidden="true">←</span> Make with Makey</NuxtLink>
            <h1 id="register-title" class="display">Register</h1>
            <p class="lede">Get your maker passport and join the Make with Makey build sprint.</p>
          </div>
          <MwmMakey scene="mwm-buddy" class="register-hero-buddy" />
        </div>
      </div>
    </header>

    <div class="field field-paper at-body">
      <div class="wrap">
        <div v-if="!enabled" class="register-panel">
          <h2 class="register-heading">Registration is unavailable</h2>
          <p>See the sprint schedule and challenge briefs.</p>
          <NuxtLink to="/makewithmakey/challenges/0" class="key">Explore challenges</NuxtLink>
        </div>
        <template v-else>
          <MwmSteps v-if="registration === 'open' || account?.registered"
            :steps="['Sign in', 'Your details', 'Passport issued']" :current="step" label="Registration steps" />
          <span class="visually-hidden" role="status">{{ busy && !account ? 'Checking your account' : '' }}</span>
          <div v-if="accountErrors.length || authErrors.length || accountRetry === 'error'" class="at-errors" role="alert">
            <p v-for="error in [...accountErrors, ...authErrors]" :key="error">{{ error }}</p>
            <button v-if="accountErrors.length || accountRetry === 'error'" type="button" class="key request-key"
              :disabled="busy || accountRetry === 'error'" :aria-busy="accountRetry === 'error'" @click="retryAccount('error')">Check again</button>
          </div>

          <section v-if="!account?.registered && !saved && registration !== 'open'" class="register-panel">
            <template v-if="registration === 'upcoming'">
              <h2 class="register-heading">Registration opens {{ istDay(REGISTRATION_OPENS) }}</h2>
              <p>See the challenge release dates and get ready for the sprint.</p>
            </template>
            <template v-else-if="registration === 'closed'">
              <h2 class="register-heading">Registration has closed</h2>
              <p>The sprint closed on {{ finalLabel(sprint) }}. If you registered, sign in to view your passport and review results.</p>
            </template>
            <h2 v-else-if="scheduleLoading" class="register-heading" role="status">Checking the registration schedule…</h2>
            <template v-else>
              <h2 class="register-heading">Couldn’t check registration</h2>
              <button type="button" class="key" @click="refreshSchedule({ dedupe: 'defer' })">Try again</button>
            </template>
          </section>

          <div v-if="account?.registered && !completeProfile" class="mwm-issued">
            <div class="field-blue mwm-passport-card" :class="{ 'is-issuing': issuing }">
              <div class="register-passport-header">
                <p class="label">Maker passport</p>
                <p class="mwm-issued-stamp">Issued</p>
              </div>
              <div class="register-passport-identity">
                <h2 ref="issuedHeading" class="thanks-title mwm-passport-name" tabindex="-1">{{ account.participant.name }}</h2>
                <p class="register-passport-locator">
                  <span>@{{ account.participant.handle }}</span>
                  <span>{{ account.participant.city }}</span>
                </p>
                <p class="mwm-passport-no">
                  <span class="visually-hidden">{{ account.participant.passport_number }}</span>
                  <span aria-hidden="true">
                    <span v-for="(character, i) in account.participant.passport_number" :key="i" class="passport-character"
                      :style="{ '--character': i }">{{ character }}</span>
                  </span>
                </p>
              </div>
              <div v-if="account.rewards.rewards.length" class="register-rewards">
                <p id="register-rewards-label" class="label">Rewards earned</p>
                <ul aria-labelledby="register-rewards-label">
                  <li v-for="reward in account.rewards.rewards" :key="reward.reward">{{ reward.reward }}</li>
                </ul>
              </div>
              <div class="mwm-keys register-passport-actions">
                <NuxtLink :to="PASSPORT_LINK" class="key key-red">Your passport</NuxtLink>
                <NuxtLink :to="SUBMIT_LINK" class="register-text-action">Submit a build</NuxtLink>
                <button type="button" class="register-text-action request-key" :disabled="authBusy" :aria-busy="authBusy" @click="signOut">Sign out</button>
              </div>
            </div>
            <MwmMakey scene="mwm-stamp" class="mwm-issued-makey" />
          </div>
          <div v-if="account?.registered && !completeProfile && offerPhoto" class="register-panel register-photo">
            <MwmPhotoUpload title="Add a passport photo (optional)" />
            <button type="button" class="register-text-action" @click="offerPhoto = false">
              {{ account.hasPhoto ? 'Done' : 'Skip for now' }}
            </button>
          </div>

          <div v-else-if="!account && registration !== 'upcoming'" id="sign-up" class="mwm-anchor register-sign-in" @input="typing">
            <section class="register-panel register-auth" :aria-busy="busy"
              :aria-label="busy ? 'Registration account' : undefined" :aria-labelledby="busy ? undefined : 'register-auth-title'">
              <div v-if="busy" class="register-auth-skeleton">
                <LoadingSkeleton :width="18" :height="1.5" />
                <LoadingSkeleton :width="20" />
                <LoadingSkeleton shape="block" class="register-auth-skeleton-key" :width="12" :height="3" />
                <LoadingSkeleton :lines="3" :width="17" />
              </div>
              <div class="register-auth-content" :class="{ 'is-checking': busy }" :inert="busy">
                <h2 id="register-auth-title" ref="authHeading" class="register-heading" tabindex="-1">
                  {{ registration === 'closed' ? 'Sign in to view your passport' : signInOpen && signingUp ? 'Create an account' : 'Sign in to register' }}
                </h2>
                <p>Use Google or get a one-time code by email.</p>
                <div v-if="!busy && signInOpen" class="register-clerk">
                  <ClientOnly>
                    <ClerkSignUp
                      v-if="signingUp && registration !== 'closed'"
                      routing="hash"
                      oauth-flow="popup"
                      :sign-in-url="REGISTER_LINK"
                      :fallback-redirect-url="REGISTER_LINK"
                      :sign-in-fallback-redirect-url="REGISTER_LINK"
                      :appearance="clerkAppearance"
                    />
                    <ClerkSignIn
                      v-else
                      routing="hash"
                      oauth-flow="popup"
                      :with-sign-up="registration !== 'closed'"
                      :sign-up-url="registration === 'closed' ? undefined : signUpUrl"
                      :fallback-redirect-url="REGISTER_LINK"
                      :sign-up-fallback-redirect-url="REGISTER_LINK"
                      :appearance="clerkAppearance"
                    />
                  </ClientOnly>
                </div>
                <div v-else class="register-auth-action">
                  <button class="key key-red request-key" type="button" :disabled="authBusy" :aria-busy="authBusy" @click="signIn">Sign in</button>
                  <span class="visually-hidden" role="status">{{ authBusy ? 'Loading sign-in…' : '' }}</span>
                </div>
                <ul id="register-benefits-title" class="register-benefits" aria-label="Registration benefits">
                  <li>Free, one-time registration</li>
                  <li>Your own maker passport</li>
                  <li>A stamp for every accepted build</li>
                </ul>
              </div>
            </section>
          </div>

          <div v-else-if="saved" class="register-panel" role="status">
            <h2 class="register-heading">{{ completeProfile ? 'Profile saved' : 'Registration saved' }}</h2>
            <p>{{ busy ? 'Opening your passport…' : 'Check your account again to open your passport.' }}</p>
            <button v-if="(!busy || accountRetry === 'saved') && !accountErrors.length" class="key request-key" type="button"
              :disabled="busy || accountRetry === 'saved'" :aria-busy="accountRetry === 'saved'" @click="retryAccount('saved')">Check again</button>
          </div>
          <div v-else-if="account && !account.email && registration === 'open'" class="register-panel">
            <h2 class="register-heading">Verify your email</h2>
            <p>Verify your email with your sign-in provider, then sign out and sign in again to continue.</p>
            <button class="key request-key" type="button" :disabled="authBusy" :aria-busy="authBusy" @click="signOut">Sign out</button>
          </div>
          <MwmFormSections v-if="!saved && (completeProfile || (registration === 'open' && account?.email && !account.registered))"
            ref="detailsForm" class="register-details" tabindex="-1"
            :aria-label="completeProfile ? 'Complete your profile' : 'Your registration details'"
            novalidate data-clarity-mask="true" @input="typing" @submit.prevent="submitRegistration">
            <div class="at-hp" aria-hidden="true">
              <label for="reg-website">Website</label>
              <input id="reg-website" v-model="form.website" type="text" tabindex="-1" autocomplete="off" />
            </div>

            <InterestSection
              :title="completeProfile ? '1. Complete your profile' : '1. About you'"
              subtitle="Fields marked * are required."
            >
              <MwmMakey scene="mwm-buddy" small class="mwm-form-buddy" />
              <div class="register-profile-fields">
                <div v-if="!completeProfile" class="register-field-grid">
                  <InterestField label="Name" required html-for="reg-name">
                    <input id="reg-name" v-model="form.name" :maxlength="MAX_LEN.name" class="at-input"
                      autocomplete="name" required v-bind="fieldA11y('reg-name')" />
                    <p v-if="feedback.fields['reg-name']" id="reg-name-error" class="register-field-error">{{ feedback.fields['reg-name'] }}</p>
                  </InterestField>
                  <InterestField label="Email address" html-for="reg-email">
                    <input id="reg-email" :value="account?.email" class="at-input" type="email" autocomplete="email"
                      aria-describedby="reg-email-hint" readonly />
                    <p id="reg-email-hint" class="register-field-hint">From your sign-in.</p>
                  </InterestField>
                </div>

                <div class="register-field-grid">
                  <InterestField label="Designation" required html-for="reg-designation">
                    <select id="reg-designation" v-model="form.designation" class="at-input" required
                      v-bind="fieldA11y('reg-designation')">
                      <option value="" disabled>Choose a designation</option>
                      <option v-for="value in DESIGNATIONS" :key="value" :value="value">{{ value[0]!.toUpperCase() + value.slice(1) }}</option>
                    </select>
                    <p v-if="feedback.fields['reg-designation']" id="reg-designation-error" class="register-field-error">{{ feedback.fields['reg-designation'] }}</p>
                  </InterestField>
                  <InterestField v-if="form.designation === 'other'" label="Other designation" required html-for="reg-designation-other">
                    <input id="reg-designation-other" v-model="form.designation_other" :maxlength="MAX_LEN.designationOther"
                      class="at-input" required v-bind="fieldA11y('reg-designation-other')" />
                    <p v-if="feedback.fields['reg-designation-other']" id="reg-designation-other-error" class="register-field-error">{{ feedback.fields['reg-designation-other'] }}</p>
                  </InterestField>
                  <InterestField class="register-organisation" label="Organisation" :required="needsOrganisation(form.designation)" html-for="reg-organisation">
                    <input id="reg-organisation" v-model="form.organisation" :maxlength="MAX_LEN.organisation"
                      :required="needsOrganisation(form.designation)" class="at-input" autocomplete="organization"
                      v-bind="fieldA11y('reg-organisation', true)" />
                    <p v-if="feedback.fields['reg-organisation']" id="reg-organisation-error" class="register-field-error">{{ feedback.fields['reg-organisation'] }}</p>
                    <p id="reg-organisation-hint" class="register-field-hint">
                      {{ needsOrganisation(form.designation) ? 'Enter your school, college or workplace.' : 'Optional for your designation.' }}
                    </p>
                  </InterestField>
                </div>

                <div class="register-field-grid">
                  <InterestField label="City" required html-for="reg-city">
                    <input id="reg-city" v-model="form.city" :maxlength="MAX_LEN.short" class="at-input"
                      autocomplete="address-level2" required v-bind="fieldA11y('reg-city')" />
                    <p v-if="feedback.fields['reg-city']" id="reg-city-error" class="register-field-error">{{ feedback.fields['reg-city'] }}</p>
                  </InterestField>
                  <InterestField label="District" required html-for="reg-district">
                    <select id="reg-district" v-model="form.district" class="at-input" required
                      v-bind="fieldA11y('reg-district', true)">
                      <option value="" disabled>Choose a district</option>
                      <option v-for="district in KERALA_DISTRICTS" :key="district">{{ district }}</option>
                    </select>
                    <p v-if="feedback.fields['reg-district']" id="reg-district-error" class="register-field-error">{{ feedback.fields['reg-district'] }}</p>
                    <p id="reg-district-hint" class="register-field-hint">Outside Kerala? Choose Elsewhere.</p>
                  </InterestField>
                </div>

                <div class="register-field-grid">
                  <InterestField label="WhatsApp phone" html-for="reg-phone">
                    <input id="reg-phone" v-model="form.phone" :maxlength="MAX_LEN.phone" class="at-input"
                      type="tel" autocomplete="tel" v-bind="fieldA11y('reg-phone', true)" />
                    <p v-if="feedback.fields['reg-phone']" id="reg-phone-error" class="register-field-error">{{ feedback.fields['reg-phone'] }}</p>
                    <p id="reg-phone-hint" class="register-field-hint">Optional. Only you and the organisers can see this.</p>
                  </InterestField>
                  <InterestField v-if="!completeProfile" label="GitHub username" html-for="reg-github">
                    <input id="reg-github" v-model="form.github_username" :maxlength="MAX_LEN.github" class="at-input"
                      autocomplete="off" autocapitalize="none" spellcheck="false" v-bind="fieldA11y('reg-github', true)" />
                    <p v-if="feedback.fields['reg-github']" id="reg-github-error" class="register-field-error">{{ feedback.fields['reg-github'] }}</p>
                    <p id="reg-github-hint" class="register-field-hint">Optional. Enter just the username, without the profile link.</p>
                  </InterestField>
                </div>
              </div>
            </InterestSection>

            <InterestSection title="2. Build plans" subtitle="Choose an in-person build-a-thon or take part online.">
              <fieldset id="reg-buildathon" class="mwm-fieldset">
                <legend class="at-legend">Where will you build? <span class="at-req" aria-hidden="true">*</span></legend>
                <div class="at-choices register-build-choices">
                  <label v-for="o in BUILDATHON" :key="o.value" class="at-choice">
                    <input v-model="form.buildathon" type="radio" name="reg-buildathon" :value="o.value" required
                      v-bind="fieldA11y('reg-buildathon')" />
                    <span>{{ o.label }}</span>
                  </label>
                </div>
                <p v-if="feedback.fields['reg-buildathon']" id="reg-buildathon-error" class="register-field-error">{{ feedback.fields['reg-buildathon'] }}</p>
              </fieldset>
            </InterestSection>

            <InterestSection v-if="!completeProfile" title="3. Age and consent"
              subtitle="Choose how your participation can be shared.">
              <fieldset class="mwm-fieldset">
                <legend class="visually-hidden">Age and consent</legend>
                <div class="at-choices one-col">
                  <label class="at-choice">
                    <input v-model="form.under18" type="checkbox" name="under18" />
                    <span>I am under 18</span>
                  </label>
                  <label v-if="form.under18" class="at-choice">
                    <input id="reg-guardian" v-model="form.guardian_consent" type="checkbox" required
                      v-bind="fieldA11y('reg-guardian')" />
                    <span>My parent or guardian agrees to let me take part <span class="at-req" aria-hidden="true">*</span></span>
                  </label>
                  <p v-if="feedback.fields['reg-guardian']" id="reg-guardian-error" class="register-field-error">{{ feedback.fields['reg-guardian'] }}</p>
                  <p v-if="form.under18" class="register-field-hint">Your passport and builds stay off the public listing if you are under 18.</p>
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
                <div v-if="feedback.general.length" class="at-errors" role="alert">
                  <p v-for="error in feedback.general" :key="error">{{ error }}</p>
                </div>
                <div class="register-submit">
                  <p>{{ completeProfile ? 'Save your details to reopen your passport.' : 'Your maker passport will open after you register.' }}</p>
                  <button class="key key-red at-submit request-key" type="submit" :disabled="submitting" :aria-busy="submitting">
                    {{ completeProfile ? 'Save profile' : 'Register' }}
                  </button>
                  <span class="visually-hidden" role="status">
                    {{ submitting ? (completeProfile ? 'Saving your profile…' : 'Issuing your passport…') : '' }}
                  </span>
                </div>
              </div>
            </div>
          </MwmFormSections>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped src="../../interest/components/form-sheet.css"></style>
<style>
/* The root motion state also covers the Pause key. */
html:not([data-motion='running']) .register-sheet :is(.at-input, .at-choice, .key) {
  transition: none;
}
html:not([data-motion='running']) .register-sheet .key:is(:active, .is-down) {
  transform: none;
}
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .register-sheet .is-issuing {
    animation: mwm-card-enter 320ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .register-sheet .is-issuing .mwm-issued-stamp {
    animation: mwm-press 350ms var(--ease-out, ease-out) 320ms backwards;
  }
  html[data-motion='running'] .register-sheet .is-issuing .passport-character {
    animation: mwm-type 160ms step-end calc(670ms + min(220ms, 24ms * var(--character))) backwards;
  }
}
@keyframes mwm-card-enter {
  from { opacity: 0.25; transform: translateY(0.65rem) rotate(-1.5deg); }
}
@keyframes mwm-press {
  from { opacity: 0; transform: translateY(-0.35rem) rotate(-6deg) scale(1.45); }
  65% { opacity: 1; transform: rotate(-6deg) scale(0.95); }
  to { opacity: 1; transform: rotate(-6deg); }
}
@keyframes mwm-type {
  from { opacity: 0; }
  1%, to { opacity: 1; }
}
</style>

<style scoped>
.at-shell {
  --register-gap: clamp(1.25rem, 4vw, 3.75rem);
  --register-pair: minmax(0, 1.2fr) minmax(0, 1fr);
}

.register-hero {
  padding-block: 0.5rem clamp(1rem, 2vw, 2rem);
}

.register-hero-grid {
  display: grid;
  grid-template-columns: var(--register-pair);
  align-items: center;
  gap: var(--register-gap);
}

.register-hero-copy {
  container-type: inline-size;
  padding-block-end: clamp(0.5rem, 2vw, 2rem);
}

.register-back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: max(44px, 2.75rem);
  color: var(--field-blue);
  font-size: 0.875rem;
  text-underline-offset: 0.2em;
}

.register-back:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }

.register-hero-copy .display {
  font-size: min(7.5rem, 14cqi);
}

.register-hero-copy .lede {
  max-width: 34ch;
  margin-top: 0.75rem;
  color: var(--field-blue);
}

.register-hero-grid > .register-hero-buddy {
  width: min(100%, 14.5rem);
  justify-self: center;
}

.mwm-issued {
  display: grid;
  grid-template-columns: var(--register-pair);
  align-items: start;
  gap: var(--register-gap);
}

.register-panel {
  container-type: inline-size;
  min-width: 0;
  max-width: 36rem;
  padding: clamp(1rem, 3vw, 2rem);
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
}

.register-auth { display: grid; grid-template-columns: minmax(0, 1fr); }
.register-auth > div { grid-area: 1 / 1; min-width: 0; }
.register-auth-content.is-checking { visibility: hidden; }

.register-heading {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(var(--pn-d3), 8cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
  overflow-wrap: anywhere;
}

.register-panel > p,
.register-auth-content > p {
  margin: 0.625rem 0 0;
  color: var(--pn-label);
}

.register-panel > .key,
.register-auth-action {
  margin-top: 1.25rem;
}

.register-auth-action {
  min-height: max(44px, 3rem);
  display: flex;
  align-items: center;
}

.register-auth .key {
  min-width: min(100%, 12rem);
}

.register-auth-skeleton {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 0.875rem;
}

.register-auth-skeleton-key { margin-block: 0.375rem 0.25rem; }

.register-auth .key:disabled,
.register-text-action:disabled {
  cursor: wait;
}

.register-clerk {
  min-width: 0;
  min-height: 12rem;
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 0.125rem solid var(--pn-ink);
  overflow-wrap: anywhere;
}

.register-clerk :deep(.cl-rootBox),
.register-clerk :deep(.cl-cardBox) {
  max-width: 100%;
  min-width: 0;
}

.register-clerk :deep(.cl-footerActionLink) {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
}

.register-clerk :deep(:is(a, button):focus-visible) {
  outline: 0.125rem solid var(--focus-ring);
  outline-offset: 0.125rem;
}

.register-benefits {
  margin: 0.875rem 0 0;
  padding-inline-start: 1.25rem;
  color: var(--pn-label);
}

.register-details :is(input, select, fieldset),
.register-details,
.register-auth .register-heading,
.mwm-passport-name {
  scroll-margin-top: calc(var(--sheet-bar-h, 4rem) + 1rem);
}

.register-profile-fields {
  display: grid;
  gap: 1.5rem;
  min-width: 0;
  max-width: var(--field-w);
}

.register-field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  gap: 1.25rem;
}

.register-field-grid :deep(.at-field) {
  min-width: 0;
  margin: 0;
}

.register-field-grid:has(#reg-designation-other) .register-organisation {
  grid-column: 1 / -1;
}

.at-input {
  min-height: max(44px, 3.25rem);
  font-size: max(16px, 1rem);
}

.at-input[readonly] {
  background: var(--pn-enamel);
}

.at-choice {
  min-height: max(44px, 3.25rem);
  overflow-wrap: anywhere;
}

.register-build-choices {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.25rem), 1fr));
}

.at-shell :deep(.at-req) {
  color: var(--field-blue);
}

.register-field-hint,
.register-field-error {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.45;
  color: var(--pn-label);
}

.register-field-error {
  font-weight: 600;
  color: var(--field-blue);
}

.mwm-fieldset > .register-field-error {
  margin-top: 0.625rem;
}

.at-input[aria-invalid='true'],
.at-choice:has(input[aria-invalid='true']):not(:has(input:checked)),
.at-errors {
  border-color: var(--field-blue);
}

.at-errors p {
  color: var(--pn-ink);
}

.at-end {
  padding-top: 1.5rem;
}

.register-submit {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.875rem 1.5rem;
  max-width: var(--field-w);
}

.register-submit p {
  margin: 0;
  max-width: 33ch;
  color: var(--pn-label);
}

.register-submit .at-submit {
  min-width: min(100%, 14rem);
  min-height: max(44px, 3.5rem);
}

.register-photo { display: grid; justify-items: start; gap: 0.5rem; }
.register-photo > .mwm-photo { justify-self: stretch; }

/* The card and Makey sit in sibling grid cells so the card never covers the scene. */
.mwm-issued {
  align-items: center;
}

.mwm-issued > .mwm-issued-makey {
  width: min(100%, 22rem);
  justify-self: center;
}

.mwm-passport-card {
  container-type: inline-size;
  padding: clamp(1rem, 3vw, 2.5rem);
  border: 0.125rem solid var(--field-blue);
  overflow-wrap: anywhere;
}

.register-passport-header,
.register-passport-locator {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem 1rem;
}

.register-passport-header {
  justify-content: space-between;
  padding-bottom: 0.875rem;
  border-bottom: 0.0625rem solid var(--on-blue);
}

.mwm-passport-card .label {
  color: var(--on-blue);
}

.register-passport-identity,
.register-rewards,
.register-passport-actions {
  margin-top: 1.25rem;
}

.mwm-passport-card .mwm-passport-name {
  margin: 0;
  font-size: min(var(--pn-d2), 8cqi);
  line-height: var(--lh-display);
  overflow-wrap: anywhere;
}

.register-passport-locator {
  margin: 0.5rem 0 0;
}

.mwm-passport-no {
  margin: 1rem 0 0;
  font-family: var(--font-panel);
  font-size: min(var(--pn-d3), 6.75cqi);
  font-weight: 400;
  line-height: var(--lh-display);
  letter-spacing: 0.04em;
  color: var(--field-yellow);
}

.register-rewards ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.5rem 0 0;
  padding: 0;
}

.register-rewards li {
  max-width: 100%;
  list-style: none;
  padding: 0.35rem 0.65rem;
  border: 0.0625rem solid var(--on-blue);
}

.register-passport-actions {
  padding-top: 1rem;
  border-top: 0.0625rem solid var(--on-blue);
}

.register-text-action {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
  padding-inline: 0.25rem;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}

.mwm-issued-stamp {
  margin: 0;
  padding: 0.25rem 0.55rem;
  border: 0.125rem solid currentColor;
  font-family: var(--font-panel);
  font-size: min(1rem, 5cqi);
  line-height: var(--lh-display);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--field-yellow);
  transform: rotate(-6deg);
  transform-origin: right center;
}

@media (prefers-reduced-motion: reduce) {
  .key { transition: none; }
  .key:is(:active, .is-down) { transform: none; }
}

/* The first sheet section keeps its buddy beside the fields on every width. */
.at-shell :deep(.at-section:has(.mwm-form-buddy)) {
  row-gap: 0.75rem;
}

.at-shell :deep(.at-section:has(.mwm-form-buddy) > .at-section-head) {
  grid-area: 1 / 1;
  position: static;
}

.at-shell :deep(.at-section-body:has(> .mwm-form-buddy)) {
  display: contents;
}

@media (min-width: 901px) and (min-height: 521px) {
  .at-shell :deep(.at-section:has(.mwm-form-buddy)) {
    grid-template-rows: auto minmax(0, 1fr);
  }

  .mwm-form-buddy { grid-area: 2 / 1; align-self: start; }
  .register-profile-fields { grid-area: 1 / 2 / span 2; }
}

@media (max-width: 900px), (max-height: 520px) {
  .at-shell :deep(.at-section:has(.mwm-form-buddy)) {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 0.75rem;
    align-items: center;
  }

  .at-shell :deep(.at-section:has(.mwm-form-buddy) > .at-section-head) {
    align-self: center;
  }

  .mwm-form-buddy { grid-area: 1 / 2; width: min(5rem, 20vw); }
  .register-profile-fields { grid-column: 1 / -1; }
}

@media (max-width: 740px) {
  .register-hero-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 25%);
    gap: 0.75rem;
  }

  .register-hero-copy .lede {
    margin-top: 0.5rem;
    font-size: 1rem;
  }

  .register-hero-grid > .register-hero-buddy {
    width: min(100%, 7rem);
  }

  .mwm-issued {
    grid-template-columns: minmax(0, 1fr);
  }

  .mwm-issued > .mwm-issued-makey {
    width: min(100%, 12rem);
  }
}
</style>
