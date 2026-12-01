<script setup lang="ts">
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import {
  BUILD_ATHON_PREFS,
  KERALA_DISTRICTS,
  SPRINT_PRIVACY,
  type BuildAthonPref,
  type KeralaDistrict,
} from '~~/shared/sprint/constants'
import type { SprintParticipantPublic, SprintSessionUser } from '~~/shared/sprint/types'
import { validateRegistration } from '~~/shared/sprint/validate'

definePageMeta({ layout: 'sprint-sheet' })

useSeoMeta({
  title: 'Register — Make with Makey · Maker Faire Kochi',
  description: 'Register for Make with Makey, a free four-week online build sprint leading into Maker Faire Kochi 2027.',
})

const route = useRoute()
const authError = computed(() => typeof route.query.auth === 'string' ? route.query.auth : '')
const { authHeaders, signInWithGoogle, signOut: supabaseSignOut } = useSprintAuth()

const sessionData = ref<{
  configured: { auth: boolean, db: boolean }
  user: SprintSessionUser | null
  participant: SprintParticipantPublic | null
}>({ configured: { auth: false, db: false }, user: null, participant: null })

async function refreshSession() {
  const headers = await authHeaders()
  sessionData.value = await $fetch('/api/sprint/session', { headers })
}

onMounted(refreshSession)

const user = computed(() => sessionData.value?.user ?? null)
const configured = computed(() => sessionData.value?.configured ?? { auth: false, db: false })
const authActionError = ref('')

const form = reactive({
  name: sessionData.value?.participant?.name ?? '',
  email: '',
  githubUsername: sessionData.value?.participant?.githubUsername ?? '',
  city: sessionData.value?.participant?.city ?? '',
  district: (sessionData.value?.participant?.district ?? 'Ernakulam') as KeralaDistrict,
  teamType: (sessionData.value?.participant?.teamType ?? 'solo') as 'solo' | 'duo',
  teamName: sessionData.value?.participant?.teamName ?? '',
  partnerGithubUsername: sessionData.value?.participant?.partnerGithubUsername ?? '',
  offlineBuildDays: false,
  offlineLocation: 'kochi' as 'kochi' | 'calicut',
  publicListingConsent: sessionData.value?.participant?.publicListingConsent ?? false,
  featureConsent: sessionData.value?.participant?.featureConsent ?? false,
  privacyAcknowledged: false,
})

const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const savedMessage = ref('')

async function onSubmit() {
  errors.value = {}
  savedMessage.value = ''

  const buildAthonPref: BuildAthonPref = form.offlineBuildDays ? form.offlineLocation : 'online'

  const check = validateRegistration({
    name: form.name,
    email: form.email,
    githubUsername: form.githubUsername,
    city: form.city,
    district: form.district,
    teamType: form.teamType,
    teamName: form.teamType === 'duo' ? form.teamName : undefined,
    partnerGithubUsername: form.teamType === 'duo' ? form.partnerGithubUsername : undefined,
    buildAthonPref,
    publicListingConsent: form.publicListingConsent,
    featureConsent: form.featureConsent,
    privacyAcknowledged: form.privacyAcknowledged,
  })

  if (!check.ok) {
    errors.value = check.errors
    return
  }

  submitting.value = true
  try {
    const headers = await authHeaders()
    await $fetch('/api/sprint/register', {
      method: 'POST',
      headers,
      body: check.data,
    })
    await refreshSession()
    savedMessage.value = 'Registration saved. You are ready to build and submit.'
  } catch (err: unknown) {
    const e = err as { data?: { errors?: Record<string, string>, statusMessage?: string }, statusMessage?: string }
    if (e?.data?.errors) {
      errors.value = e.data.errors
    } else {
      errors.value = { form: e?.data?.statusMessage || e?.statusMessage || 'Could not save registration.' }
    }
  } finally {
    submitting.value = false
  }
}

async function signOut() {
  await supabaseSignOut()
  await refreshSession()
}

async function handleGoogleSignIn() {
  authActionError.value = ''
  try {
    await signInWithGoogle('/makewithmakey/register')
  } catch (err: unknown) {
    authActionError.value = err instanceof Error ? err.message : 'Google sign-in failed.'
  }
}
</script>

<template>
  <div class="at-shell">
    <section class="field field-yellow at-hero">
      <div class="wrap at-hero-in">
        <div class="at-title-box">
          <p class="label">Make with Makey · Free Registration</p>
          <h1 class="display at-title">Register</h1>
        </div>
        <div>
          <p class="lede at-lede">
            Sign in with GitHub, pick solo or duo, and set your Maker Map and Faire preferences.
          </p>
          <p class="at-note">
            Sprint period: 21 December 2026 – 20 January 2027 (Week 0 kickoff: 14 December 2026).
          </p>
        </div>
      </div>
    </section>

    <section class="field field-paper at-body">
      <div class="wrap">
        <div v-if="authError" class="status-banner is-error" role="alert">
          <template v-if="authError === 'unconfigured'">
            GitHub sign-in is not configured in this environment yet.
          </template>
          <template v-else>
            GitHub sign-in could not be completed ({{ authError }}). Please try again.
          </template>
        </div>

        <div v-if="!configured.auth || !configured.db" class="status-banner" role="status">
          <strong>Local / preview mode:</strong> GitHub OAuth or Supabase credentials are not configured in this environment, so account sign-in and saving are disabled.
        </div>

        <div v-if="savedMessage" class="thanks-panel" role="status">
          <h2 class="display-2">You’re registered.</h2>
          <p class="copy thanks-copy">{{ savedMessage }}</p>
          <div class="thanks-actions">
            <NuxtLink to="/makewithmakey/submit" class="key key-red">Go to Submit</NuxtLink>
            <NuxtLink to="/makewithmakey/passport" class="key">View Maker Passport</NuxtLink>
          </div>
        </div>

        <form class="at-form" novalidate @submit.prevent="onSubmit">
          <InterestSection title="1. You" subtitle="Your Maker Passport identity and GitHub account.">
            <div class="auth-box">
              <template v-if="user">
                <p class="auth-signed">
                  Signed in with Google{{ user.email ? ` as ${user.email}` : '' }}
                </p>
                <div class="auth-actions">
                  <button type="button" class="chip" @click="signOut">Sign out</button>
                </div>
              </template>
              <template v-else>
                <p class="auth-prompt">Sign in with Google to register and manage your submissions.</p>
                <div class="auth-actions">
                  <button
                    type="button"
                    class="key key-red"
                    :disabled="!configured.auth"
                    @click="handleGoogleSignIn"
                  >
                    Continue with Google
                  </button>
                </div>
              </template>
              <p v-if="authActionError" class="field-error" role="alert">{{ authActionError }}</p>
            </div>

            <div class="field-group">
              <label for="reg-name" class="field-label">Full name</label>
              <input id="reg-name" v-model="form.name" type="text" class="at-input" autocomplete="name" required maxlength="100" />
              <p v-if="errors.name" class="field-error" role="alert">{{ errors.name }}</p>
            </div>

            <div class="field-group">
              <label for="reg-email" class="field-label">Email address</label>
              <input id="reg-email" v-model="form.email" type="email" class="at-input" autocomplete="email" required maxlength="160" />
              <p class="field-hint">Used only for submission reviews and reward coordination. Never published.</p>
              <p v-if="errors.email" class="field-error" role="alert">{{ errors.email }}</p>
            </div>

            <div class="field-group">
              <label for="reg-github" class="field-label">GitHub username</label>
              <input id="reg-github" v-model="form.githubUsername" type="text" class="at-input" placeholder="octocat" required maxlength="39" />
              <p class="field-hint">Used to link your Maker Passport and verify challenge repositories.</p>
              <p v-if="errors.githubUsername" class="field-error" role="alert">{{ errors.githubUsername }}</p>
            </div>

            <div class="field-row">
              <div class="field-group">
                <label for="reg-city" class="field-label">City / Town</label>
                <input id="reg-city" v-model="form.city" type="text" class="at-input" autocomplete="address-level2" required maxlength="80" />
                <p v-if="errors.city" class="field-error" role="alert">{{ errors.city }}</p>
              </div>

              <div class="field-group">
                <label for="reg-district" class="field-label">District</label>
                <select id="reg-district" v-model="form.district" class="at-input">
                  <option v-for="d in KERALA_DISTRICTS" :key="d" :value="d">{{ d }}</option>
                </select>
                <p v-if="errors.district" class="field-error" role="alert">{{ errors.district }}</p>
              </div>
            </div>
          </InterestSection>

          <InterestSection title="2. Team" subtitle="Build solo or with one partner.">
            <fieldset class="choice-fieldset">
              <legend class="field-label">Team size</legend>
              <div class="choice-grid">
                <label class="choice-tile" :class="{ 'is-picked': form.teamType === 'solo' }">
                  <input v-model="form.teamType" type="radio" value="solo" class="visually-hidden" />
                  <span>Solo (1 maker)</span>
                </label>
                <label class="choice-tile" :class="{ 'is-picked': form.teamType === 'duo' }">
                  <input v-model="form.teamType" type="radio" value="duo" class="visually-hidden" />
                  <span>Duo (2 makers)</span>
                </label>
              </div>
            </fieldset>

            <template v-if="form.teamType === 'duo'">
              <div class="field-group">
                <label for="reg-team-name" class="field-label">Team name</label>
                <input id="reg-team-name" v-model="form.teamName" type="text" class="at-input" maxlength="60" />
                <p v-if="errors.teamName" class="field-error" role="alert">{{ errors.teamName }}</p>
              </div>

              <div class="field-group">
                <label for="reg-partner" class="field-label">Partner’s GitHub username</label>
                <input id="reg-partner" v-model="form.partnerGithubUsername" type="text" class="at-input" placeholder="octocat" maxlength="39" />
                <p v-if="errors.partnerGithubUsername" class="field-error" role="alert">{{ errors.partnerGithubUsername }}</p>
              </div>
            </template>
          </InterestSection>

          <InterestSection title="3. Build-a-thon" subtitle="The sprint is online. Optional offline build days run on Saturdays (26 Dec, 2 Jan, 9 Jan, 16 Jan).">
            <fieldset class="choice-fieldset">
              <legend class="field-label">Interested in participating in optional offline build days?</legend>
              <div class="choice-grid">
                <label class="choice-tile" :class="{ 'is-picked': !form.offlineBuildDays }">
                  <input v-model="form.offlineBuildDays" type="radio" :value="false" class="visually-hidden" />
                  <span>No, online only</span>
                </label>
                <label class="choice-tile" :class="{ 'is-picked': form.offlineBuildDays }">
                  <input v-model="form.offlineBuildDays" type="radio" :value="true" class="visually-hidden" />
                  <span>Yes, interested</span>
                </label>
              </div>
            </fieldset>

            <fieldset v-if="form.offlineBuildDays" class="choice-fieldset" style="margin-top: 1.25rem;">
              <legend class="field-label">Preferred offline build-day location</legend>
              <div class="choice-grid">
                <label class="choice-tile" :class="{ 'is-picked': form.offlineLocation === 'kochi' }">
                  <input v-model="form.offlineLocation" type="radio" value="kochi" class="visually-hidden" />
                  <span>TinkerSpace, Kochi</span>
                </label>
                <label class="choice-tile" :class="{ 'is-picked': form.offlineLocation === 'calicut' }">
                  <input v-model="form.offlineLocation" type="radio" value="calicut" class="visually-hidden" />
                  <span>TinkerSpace, Calicut</span>
                </label>
              </div>
            </fieldset>
          </InterestSection>

          <InterestSection title="4. Consent" subtitle="Privacy notice and optional public sharing.">
            <div class="privacy-box">
              <p class="label">Privacy notice (DPDP Act 2023)</p>
              <p class="privacy-copy">{{ SPRINT_PRIVACY.purpose }}</p>
              <p class="privacy-copy">{{ SPRINT_PRIVACY.retention }}</p>
              <p class="privacy-copy">
                Questions or withdrawal requests:
                <a :href="`mailto:${SPRINT_PRIVACY.contactEmail}`">{{ SPRINT_PRIVACY.contactEmail }}</a>.
              </p>
            </div>

            <label class="consent-row">
              <input v-model="form.privacyAcknowledged" type="checkbox" />
              <span>I have read the privacy notice and consent to my registration data being used to run Make with Makey. (Required)</span>
            </label>
            <p v-if="errors.privacyAcknowledged" class="field-error" role="alert">{{ errors.privacyAcknowledged }}</p>

            <label class="consent-row">
              <input v-model="form.publicListingConsent" type="checkbox" />
              <span>List my accepted builds and public Maker Passport on the Maker Map (city/district level only, email never shown). (Optional)</span>
            </label>

            <label class="consent-row">
              <input v-model="form.featureConsent" type="checkbox" />
              <span>Grant permission to feature my accepted project at Maker Faire Kochi 2027. (Optional)</span>
            </label>

            <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>

            <div class="submit-row">
              <button
                type="submit"
                class="key key-red"
                :disabled="submitting || !user || !configured.db"
              >
                {{ submitting ? 'Saving…' : 'Complete registration' }}
              </button>
              <span v-if="!user" class="submit-note">Sign in with Google in Section 01 to submit.</span>
            </div>
          </InterestSection>
        </form>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import '~/modules/interest/components/form-sheet.css';

.status-banner {
  margin-bottom: 2rem;
  padding: 1rem 1.25rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
  font-size: 0.98rem;
}

.status-banner.is-error {
  border-color: var(--color-red-cta);
  color: var(--color-red-cta);
}

.thanks-panel {
  margin-bottom: 2.5rem;
  padding: 2rem;
  background: var(--field-blue);
  color: var(--on-blue);
}

.thanks-panel .display-2 {
  color: var(--field-yellow);
}

.thanks-copy {
  margin-top: 0.75rem;
}

.thanks-actions {
  margin-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.auth-box {
  padding: 1.25rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
  max-width: var(--field-w);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.auth-signed,
.auth-prompt {
  font-size: 0.98rem;
}

.field-group {
  margin-top: 1.25rem;
  max-width: var(--field-w);
}

.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  max-width: var(--field-w);
}

.field-label {
  display: block;
  margin-bottom: 0.45rem;
  font-weight: 700;
  font-size: 0.92rem;
}

.field-hint {
  margin-top: 0.35rem;
  font-size: 0.85rem;
  color: var(--pn-label);
}

.field-error {
  margin-top: 0.4rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-red-cta);
}

.choice-fieldset {
  border: 0;
  max-width: var(--field-w);
}

.choice-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.75rem;
}

.choice-tile {
  display: flex;
  align-items: center;
  min-height: 52px;
  padding: 0.75rem 1rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
  font-weight: 600;
  cursor: pointer;
}

.choice-tile.is-picked {
  background: var(--field-blue);
  color: var(--on-blue);
  border-color: var(--field-blue);
}

.choice-tile:focus-within {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.privacy-box {
  padding: 1.25rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
  max-width: var(--field-w);
  margin-bottom: 1.25rem;
}

.privacy-copy {
  margin-top: 0.6rem;
  font-size: 0.92rem;
  line-height: 1.5;
}

.privacy-copy a {
  color: var(--field-blue);
  text-decoration: underline;
}

.consent-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  max-width: var(--field-w);
  margin-top: 1rem;
  font-size: 0.95rem;
  line-height: 1.45;
  cursor: pointer;
}

.consent-row input {
  width: 20px;
  height: 20px;
  margin-top: 2px;
  flex: none;
}

.submit-row {
  margin-top: 2rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.submit-note {
  font-size: 0.9rem;
  color: var(--pn-label);
}

@media (max-width: 700px) {
  .field-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
