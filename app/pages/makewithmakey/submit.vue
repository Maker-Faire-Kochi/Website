<script setup lang="ts">
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { DOCUMENTATION_CHECKLIST, SPRINT_DEADLINE_LABEL } from '~~/shared/sprint/constants'
import type {
  ChallengeBriefPublic,
  RepoCheckResult,
  SprintParticipantPublic,
  SprintSessionUser,
} from '~~/shared/sprint/types'
import { validateSubmission } from '~~/shared/sprint/validate'

definePageMeta({ layout: 'sprint-sheet' })

useSeoMeta({
  title: 'Submit Build — Make with Makey · Maker Faire Kochi',
  description: 'Submit or update your Make with Makey challenge build.',
})

interface MyEntry {
  id: string
  week: number
  project_title: string
  summary: string
  repo_url: string
  live_demo_url: string | null
  video_url: string
  bom_cost_inr: number
  status: 'pending_review' | 'accepted' | 'requires_action' | 'rejected'
  reviewer_note: string | null
  review_feedback?: string | null
  repo_checks: RepoCheckResult | null
  feature_consent: boolean
  public_listing_consent: boolean
  ai_used: boolean
  ai_disclosure: string | null
}

const route = useRoute()
const { authHeaders, signInWithGoogle } = useSprintAuth()

const sessionData = ref<{
  configured: { auth: boolean, db: boolean }
  user: SprintSessionUser | null
  participant: SprintParticipantPublic | null
  entries: MyEntry[]
}>({ configured: { auth: false, db: false }, user: null, participant: null, entries: [] })

async function refreshSession() {
  const headers = await authHeaders()
  sessionData.value = await $fetch('/api/sprint/session', { headers })
}

onMounted(refreshSession)

const { data: chData } = await useFetch<{ challenges: ChallengeBriefPublic[] }>('/api/sprint/challenges')

const user = computed(() => sessionData.value?.user ?? null)
const participant = computed(() => sessionData.value?.participant ?? null)
const configured = computed(() => sessionData.value?.configured ?? { auth: false, db: false })
const unlockedWeeks = computed(() => (chData.value?.challenges ?? []).filter(c => c.unlocked))
const myEntries = computed(() => sessionData.value?.entries ?? [])

const queryWeek = Number(route.query.week)
const initialWeek = unlockedWeeks.value.some(w => w.week === queryWeek)
  ? queryWeek
  : (unlockedWeeks.value[0]?.week ?? 0)

const form = reactive({
  week: initialWeek as 0 | 1 | 2 | 3 | 4,
  projectTitle: '',
  summary: '',
  repoUrl: '',
  liveDemoUrl: '',
  videoUrl: '',
  partnerGithubUsername: participant.value?.partnerGithubUsername ?? '',
  bomCostInr: 0,
  featureConsent: participant.value?.featureConsent ?? false,
  publicListingConsent: participant.value?.publicListingConsent ?? false,
  checklistConfirmed: [] as string[],
  aiUsed: false,
  aiDisclosure: '',
})

const repoCheck = ref<RepoCheckResult | null>(null)
const checkingRepo = ref(false)
const repoCheckError = ref('')
const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const submitSuccess = ref('')

function loadExistingForWeek(w: number) {
  const existing = myEntries.value.find(e => e.week === w)
  if (!existing) return
  form.projectTitle = existing.project_title
  form.summary = existing.summary
  form.repoUrl = existing.repo_url
  form.liveDemoUrl = existing.live_demo_url ?? ''
  form.videoUrl = existing.video_url
  form.bomCostInr = Number(existing.bom_cost_inr)
  form.featureConsent = existing.feature_consent
  form.publicListingConsent = existing.public_listing_consent
  form.aiUsed = existing.ai_used
  form.aiDisclosure = existing.ai_disclosure ?? ''
  repoCheck.value = existing.repo_checks
}

watch(() => form.week, loadExistingForWeek, { immediate: true })

async function runRepoCheck() {
  repoCheckError.value = ''
  repoCheck.value = null
  checkingRepo.value = true
  try {
    const headers = await authHeaders()
    const res = await $fetch<{ ok: boolean, check: RepoCheckResult }>('/api/sprint/repo-check', {
      method: 'POST',
      headers,
      body: { repoUrl: form.repoUrl },
    })
    repoCheck.value = res.check
  } catch (err: unknown) {
    const e = err as { data?: { error?: string, statusMessage?: string }, statusMessage?: string }
    repoCheckError.value = e?.data?.error || e?.data?.statusMessage || e?.statusMessage || 'Repository check failed.'
  } finally {
    checkingRepo.value = false
  }
}

async function onSubmit() {
  errors.value = {}
  submitSuccess.value = ''

  const check = validateSubmission({
    week: Number(form.week),
    projectTitle: form.projectTitle,
    summary: form.summary,
    repoUrl: form.repoUrl,
    liveDemoUrl: form.liveDemoUrl || undefined,
    videoUrl: form.videoUrl,
    partnerGithubUsername: form.partnerGithubUsername || undefined,
    bomCostInr: Number(form.bomCostInr),
    featureConsent: form.featureConsent,
    publicListingConsent: form.publicListingConsent,
    checklistConfirmed: form.checklistConfirmed,
    aiUsed: form.aiUsed,
    aiDisclosure: form.aiUsed ? form.aiDisclosure : undefined,
  })

  if (!check.ok) {
    errors.value = check.errors
    return
  }

  submitting.value = true
  try {
    const headers = await authHeaders()
    const res = await $fetch<{ ok: boolean, resubmitted: boolean, entry: { repo_checks?: RepoCheckResult } }>('/api/sprint/submit', {
      method: 'POST',
      headers,
      body: check.data,
    })
    if (res.entry?.repo_checks) {
      repoCheck.value = res.entry.repo_checks
    }
    await refreshSession()
    submitSuccess.value = res.resubmitted
      ? 'Submission updated! Reviewers will re-check your build within 48 hours.'
      : 'Submission received! Reviewers will review your build within 48 hours.'
  } catch (err: unknown) {
    const e = err as { data?: { errors?: Record<string, string>, statusMessage?: string }, statusMessage?: string }
    if (e?.data?.errors) {
      errors.value = e.data.errors
    } else {
      errors.value = { form: e?.data?.statusMessage || e?.statusMessage || 'Could not submit build.' }
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="at-shell">
    <section class="field field-yellow at-hero">
      <div class="wrap at-hero-in">
        <div class="at-title-box">
          <p class="label">Make with Makey · Submissions</p>
          <h1 class="display at-title">Submit</h1>
        </div>
        <div>
          <p class="lede at-lede">
            Link your public GitHub repository, working demo video, and documentation checklist.
          </p>
          <p class="at-note">
            Final deadline: {{ SPRINT_DEADLINE_LABEL }}. Resubmissions are open anytime before the deadline.
          </p>
        </div>
      </div>
    </section>

    <section class="field field-paper at-body">
      <div class="wrap">
        <div v-if="!user" class="gate-card">
          <h2 class="display-2">Sign in with Google first</h2>
          <p class="copy gate-copy">
            Submissions require an authenticated Google account and completed registration.
          </p>
          <div class="gate-actions">
            <button type="button" class="key key-red" :disabled="!configured.auth" @click="signInWithGoogle('/makewithmakey/submit')">
              Continue with Google
            </button>
          </div>
        </div>

        <div v-else-if="!participant" class="gate-card">
          <h2 class="display-2">Complete registration first</h2>
          <p class="copy gate-copy">
            Signed in as @{{ user.githubUsername }}. Finish your sprint registration before submitting a build.
          </p>
          <div class="gate-actions">
            <NuxtLink to="/makewithmakey/register" class="key key-red">Complete registration</NuxtLink>
          </div>
        </div>

        <template v-else>
          <div v-if="myEntries.length" class="entries-box">
            <h2 class="display-3">Your submissions</h2>
            <ul class="entries-list">
              <li v-for="e in myEntries" :key="e.id" class="entry-row">
                <div>
                  <strong>Week {{ e.week }} — {{ e.project_title }}</strong>
                  <p v-if="e.reviewer_note" class="entry-note">Reviewer note: {{ e.reviewer_note }}</p>
                </div>
                <span class="status-pill" :class="`is-${e.status}`">
                  {{
                    e.status === 'accepted'
                      ? 'Accepted'
                      : e.status === 'requires_action'
                        ? 'Requires action'
                        : e.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending review'
                  }}
                </span>
              </li>
            </ul>
          </div>

          <div v-if="submitSuccess" class="thanks-panel" role="status">
            <h2 class="display-2">Submitted.</h2>
            <p class="copy">{{ submitSuccess }}</p>
          </div>

          <form class="at-form" novalidate @submit.prevent="onSubmit">
            <InterestSection title="1. Challenge & Repo" subtitle="Choose an unlocked week and verify your GitHub repository.">
              <div class="field-group">
                <label for="sub-week" class="field-label">Challenge week</label>
                <select id="sub-week" v-model="form.week" class="at-input">
                  <option v-for="w in unlockedWeeks" :key="w.week" :value="w.week">
                    {{ w.label }} — {{ w.title }}
                  </option>
                </select>
                <p v-if="!unlockedWeeks.length" class="field-error">No challenge weeks are unlocked yet.</p>
                <p v-if="errors.week" class="field-error" role="alert">{{ errors.week }}</p>
              </div>

              <div class="field-group">
                <label for="sub-title" class="field-label">Project title</label>
                <input id="sub-title" v-model="form.projectTitle" type="text" class="at-input" maxlength="100" required />
                <p v-if="errors.projectTitle" class="field-error" role="alert">{{ errors.projectTitle }}</p>
              </div>

              <div class="field-group">
                <label for="sub-summary" class="field-label">Short summary (20–500 chars)</label>
                <textarea id="sub-summary" v-model="form.summary" class="at-textarea" maxlength="500" required />
                <p v-if="errors.summary" class="field-error" role="alert">{{ errors.summary }}</p>
              </div>

              <div class="field-group">
                <label for="sub-repo" class="field-label">GitHub repository URL</label>
                <div class="repo-row">
                  <input
                    id="sub-repo"
                    v-model="form.repoUrl"
                    type="url"
                    class="at-input"
                    placeholder="https://github.com/owner/repo"
                    maxlength="240"
                    required
                  />
                  <button type="button" class="key" :disabled="checkingRepo" @click="runRepoCheck">
                    {{ checkingRepo ? 'Checking…' : 'Check repo' }}
                  </button>
                </div>
                <p v-if="errors.repoUrl" class="field-error" role="alert">{{ errors.repoUrl }}</p>
                <p v-if="repoCheckError" class="field-error" role="alert">{{ repoCheckError }}</p>
              </div>

              <div v-if="repoCheck" class="repo-check-card" role="status">
                <p class="label">Automated repository check</p>
                <ul class="check-results">
                  <li>{{ repoCheck.licenseFound ? `LICENSE found (${repoCheck.licenseSpdx})` : 'LICENSE missing' }}</li>
                  <li>{{ repoCheck.readmeFound ? 'README.md found' : 'README.md missing' }}</li>
                  <li v-if="repoCheck.readmeSectionsMissing.length">
                    README missing: {{ repoCheck.readmeSectionsMissing.join(', ') }}
                  </li>
                  <li v-else>All 10 README sections detected.</li>
                </ul>
                <p v-if="repoCheck.unavailable" class="check-warn">
                  Automated check was unavailable; your submission will still be queued for manual reviewer verification.
                </p>
              </div>
            </InterestSection>

            <InterestSection title="2. Demo & BOM" subtitle="Links to your working demo and total bill of materials cost.">
              <div class="field-group">
                <label for="sub-video" class="field-label">Working demo video URL (HTTPS)</label>
                <input id="sub-video" v-model="form.videoUrl" type="url" class="at-input" placeholder="https://..." required />
                <p v-if="errors.videoUrl" class="field-error" role="alert">{{ errors.videoUrl }}</p>
              </div>

              <div class="field-group">
                <label for="sub-live" class="field-label">Live demo link (optional, HTTPS)</label>
                <input id="sub-live" v-model="form.liveDemoUrl" type="url" class="at-input" placeholder="https://..." />
                <p v-if="errors.liveDemoUrl" class="field-error" role="alert">{{ errors.liveDemoUrl }}</p>
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="sub-bom" class="field-label">Total BOM cost (INR)</label>
                  <input id="sub-bom" v-model.number="form.bomCostInr" type="number" min="0" step="0.01" class="at-input" required />
                  <p v-if="errors.bomCostInr" class="field-error" role="alert">{{ errors.bomCostInr }}</p>
                </div>

                <div class="field-group">
                  <label for="sub-partner" class="field-label">Partner GitHub username (if duo)</label>
                  <input id="sub-partner" v-model="form.partnerGithubUsername" type="text" class="at-input" maxlength="39" />
                  <p v-if="errors.partnerGithubUsername" class="field-error" role="alert">{{ errors.partnerGithubUsername }}</p>
                </div>
              </div>
            </InterestSection>

            <InterestSection title="3. Checklist & AI" subtitle="Confirm all 10 documentation sections and disclose AI use.">
              <fieldset class="checklist-fieldset">
                <legend class="field-label">Documentation checklist (confirm all 10 are in your README)</legend>
                <label v-for="item in DOCUMENTATION_CHECKLIST" :key="item.id" class="check-row">
                  <input v-model="form.checklistConfirmed" type="checkbox" :value="item.id" />
                  <span><strong>{{ item.num }}. {{ item.title }}</strong> — {{ item.hint }}</span>
                </label>
                <p v-if="errors.checklistConfirmed" class="field-error" role="alert">{{ errors.checklistConfirmed }}</p>
              </fieldset>

              <label class="check-row ai-toggle">
                <input v-model="form.aiUsed" type="checkbox" />
                <span>AI tools were used during this build (must be disclosed)</span>
              </label>

              <div v-if="form.aiUsed" class="field-group">
                <label for="sub-ai" class="field-label">AI usage disclosure</label>
                <textarea id="sub-ai" v-model="form.aiDisclosure" class="at-textarea" maxlength="600" />
                <p v-if="errors.aiDisclosure" class="field-error" role="alert">{{ errors.aiDisclosure }}</p>
              </div>

              <label class="check-row">
                <input v-model="form.publicListingConsent" type="checkbox" />
                <span>List this build on the public Maker Map if accepted.</span>
              </label>

              <label class="check-row">
                <input v-model="form.featureConsent" type="checkbox" />
                <span>Allow Maker Faire Kochi to feature this build at the event.</span>
              </label>

              <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>

              <div class="submit-row">
                <button type="submit" class="key key-red" :disabled="submitting || !unlockedWeeks.length">
                  {{ submitting ? 'Submitting…' : 'Submit build' }}
                </button>
              </div>
            </InterestSection>
          </form>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import '~/modules/interest/components/form-sheet.css';

.gate-card {
  max-width: 44rem;
  padding: 2rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
}

.gate-copy {
  margin-top: 0.75rem;
}

.gate-actions {
  margin-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.entries-box {
  margin-bottom: 2rem;
  padding: 1.5rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
}

.entries-list {
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.75rem;
}

.entry-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--color-hairline);
}

.entry-note {
  margin-top: 0.25rem;
  font-size: 0.9rem;
  color: var(--color-red-cta);
}

.status-pill {
  padding: 0.3rem 0.75rem;
  border: 1.5px solid var(--pn-ink);
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
}

.status-pill.is-accepted {
  background: var(--field-blue);
  color: var(--field-yellow);
  border-color: var(--field-blue);
}

.status-pill.is-needs_changes {
  background: var(--color-red-cta);
  color: var(--color-white);
  border-color: var(--color-red-cta);
}

.thanks-panel {
  margin-bottom: 2rem;
  padding: 1.75rem;
  background: var(--field-blue);
  color: var(--on-blue);
}

.thanks-panel .display-2 {
  color: var(--field-yellow);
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

.repo-row {
  display: flex;
  gap: 0.75rem;
  align-items: stretch;
}

.repo-check-card {
  margin-top: 1rem;
  max-width: var(--field-w);
  padding: 1rem 1.25rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
}

.check-results {
  margin: 0.6rem 0 0;
  padding-left: 1.25rem;
  font-size: 0.92rem;
}

.check-warn {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  color: var(--color-red-cta);
}

.checklist-fieldset {
  border: 0;
  max-width: var(--field-w);
}

.check-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  max-width: var(--field-w);
  margin-top: 0.75rem;
  font-size: 0.94rem;
  line-height: 1.45;
  cursor: pointer;
}

.check-row input {
  width: 20px;
  height: 20px;
  margin-top: 2px;
  flex: none;
}

.ai-toggle {
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-hairline);
}

.field-error {
  margin-top: 0.4rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-red-cta);
}

.submit-row {
  margin-top: 2rem;
}

@media (max-width: 700px) {
  .field-row,
  .repo-row {
    grid-template-columns: minmax(0, 1fr);
    flex-direction: column;
  }
}
</style>
