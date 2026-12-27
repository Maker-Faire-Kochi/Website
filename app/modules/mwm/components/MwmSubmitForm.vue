<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import MwmSteps, { MwmFormSections } from './MwmSteps.vue'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import LoadingSkeleton from '~/components/LoadingSkeleton.vue'
import { finalLabel, HARDWARE_CHECKLIST, REVIEW_HOURS, SOFTWARE_CHECKLIST } from '~~/shared/mwm/schedule'
import { BUILD_TYPES, BUILD_TYPE_LABELS, type EntryStatus } from '~~/shared/mwm/types'
import { MAX_LEN } from '~~/shared/mwm/validate'
import InterestField from '~/modules/interest/components/InterestField.vue'
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { useChallengeFeed, useMwmWindows } from '../composables/useChallengeFeed'
import { PASSPORT_LINK, REGISTER_LINK, useMwmAccount, type MwmEntry } from '../composables/useMwmAccount'
import { useMwmConfig } from '../composables/useMwmConfig'
import { useMwmMood } from '../composables/useMwmMood'
import { PROOF_ACCEPT, PROOF_MAX_MB, PROOF_TYPES_LABEL } from '../composables/useProofUpload'
import { useSubmitForm } from '../composables/useSubmitForm'

const mwm = useMwmConfig()
const { account, enabled, busy, openWeeks, errors: accountErrors, refresh: refreshAccount } = useMwmAccount()
const { refresh: refreshWeeks, pending: weeksLoading } = useChallengeFeed()
const windows = useMwmWindows()
const submissions = computed(() => windows.value?.submissions)
const {
  form, bom, inviteHandles, invitesToSend, revokeHandles, pending, inviteSlots, submitting, editing, entries, choices,
  errors, showValidation, validationErrors, conflict, notice, inviteRequest, inviteErrors, removeProof, upload,
  hardware, hasHardware, rosterChanged,
  reset, respond, refreshEdit, submit,
} = useSubmitForm()
const { file, status, progress, message, busy: uploading } = upload
const typing = useMwmMood()
const { state: motion, view } = useMotion()
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })

function refreshOnFocus() {
  if (account.value && !busy.value && !submitting.value && !inviteRequest.value) void refreshAccount()
}
onMounted(() => window.addEventListener('focus', refreshOnFocus))
onUnmounted(() => window.removeEventListener('focus', refreshOnFocus))

// On-site nudge for a missing passport photo, dismissible for this browser session.
const PHOTO_NUDGE = 'mwm-photo-nudge-dismissed'
const photoNudgeDismissed = ref(true)
onMounted(() => {
  try { photoNudgeDismissed.value = sessionStorage.getItem(PHOTO_NUDGE) === '1' } catch { photoNudgeDismissed.value = false }
})
function dismissPhotoNudge() {
  photoNudgeDismissed.value = true
  try { sessionStorage.setItem(PHOTO_NUDGE, '1') } catch { /* private mode: this page view only */ }
}

const statusLabel: Record<EntryStatus, string> = {
  pending_review: 'Pending review', accepted: 'Accepted', requires_action: 'Needs changes', rejected: 'Rejected',
}
const invitationsSaved = computed(() => notice.value === 'Invitations saved.')
const buildSubmitted = computed(() => !!notice.value && !invitationsSaved.value)
// 0 sign in, 1 register, 2 your build, 3 in review (something is waiting on a reviewer).
const step = computed(() => !account.value ? 0 : !account.value.registered ? 1
  : buildSubmitted.value || account.value.entries.some((entry) => entry.status === 'pending_review') ? 3 : 2)
const sprint = useMwmSprint()
const weeks = useMwmWeeks()
const weekName = (id: number) => weeks.value.find((week) => week.id === id)?.title ?? ''
const hardwareAnswered = computed(() => HARDWARE_CHECKLIST.filter(({ id }) => {
  const { state, reason } = hardware[id]
  return state === 'included' || (state === 'not_applicable' && !!reason.trim())
}).length)
const proofSummary = computed(() => {
  if (file.value) {
    const label = status.value === 'done' ? 'Uploaded' : uploading.value ? 'Uploading…' : 'Upload needed'
    return `${file.value.name} · ${label}`
  }
  if (!editing.value?.proof_video_key) return 'No file attached'
  return removeProof.value ? 'Existing file will be removed' : 'Existing file attached'
})

const noticePanel = ref<HTMLElement | null>(null)
const receiptEntering = ref(false)
const retryingAccount = ref(false)
const retryingWeeks = ref(false)
const retryingUpload = ref(false)
watch(noticePanel, panel => { receiptEntering.value = !!panel && motion.value === 'running' })
watch(motion, value => { if (value !== 'running') receiptEntering.value = false })

watch(notice, async (text) => {
  if (!text) return
  await nextTick()
  noticePanel.value?.scrollIntoView({ block: 'center', behavior: motion.value === 'running' ? 'smooth' : 'instant' })
  noticePanel.value?.focus({ preventScroll: true })
})

// The shared validator returns display strings. Route known messages to the
// existing controls and keep any unmapped messages in the submission summary.
const issueTargets = [
  ['sub-weeks', 'Choose an open challenge week'],
  ['sub-team', 'Team name'],
  ['sub-title', 'Project title'],
  ['sub-summary', 'Summary'],
  ['sub-build-type', 'Choose a build type'],
  ['sub-bom', 'Total BOM cost'],
  ['sub-repo', 'Enter an https://github.com/'],
  ['sub-demo', 'Demo'],
  ['sub-invites', 'Invite one teammate'],
  ['sub-video', 'Video'],
  ['sub-proof-section', 'Upload the selected video'],
  ['sub-proof-section', 'The proof video upload'],
  ...HARDWARE_CHECKLIST.flatMap(({ id, section }) => [
    [id, `Complete the hardware checklist for ${section.toLowerCase()}`],
    [`${id}-reason`, `${section} reason`],
  ]),
  ['sub-ai', 'AI disclosure'],
] as const
const validationIssues = computed(() => validationErrors.value.map((message) => {
  const index = issueTargets.findIndex(([, prefix]) => message.startsWith(prefix))
  return { message, target: issueTargets[index]?.[0], order: index < 0 ? issueTargets.length : index }
}).sort((first, second) => first.order - second.order))
const touched = reactive(new Set<string>())
const errorSummary = ref<HTMLElement | null>(null)
const summaryIssues = computed(() => [
  ...(showValidation.value ? validationIssues.value : []),
  ...errors.value.map((message) => ({ message, target: undefined })),
  ...(conflict.value ? accountErrors.value.map((message) => ({ message, target: undefined })) : []),
])

function fieldError(id: string) {
  if (showValidation.value || touched.has(id)) return validationIssues.value.find(({ target }) => target === id)?.message
}

function fieldAttrs(id: string, hint = false) {
  const invalid = !!fieldError(id)
  return {
    id,
    'data-validation-target': id,
    'aria-invalid': invalid || undefined,
    'aria-describedby': [hint && `${id}-hint`, invalid && `${id}-error`].filter(Boolean).join(' ') || undefined,
  }
}

function onFieldBlur(event: FocusEvent) {
  const field = (event.target as HTMLElement).closest<HTMLElement>('[data-validation-target]')
  if (field && !field.contains(event.relatedTarget as Node | null)) touched.add(field.id)
}

async function submitBuild(rosterOnly = false) {
  await submit(rosterOnly)
  if (!notice.value && summaryIssues.value.length) {
    await nextTick()
    errorSummary.value?.focus()
  }
}

function focusField(id: string) {
  const target = document.getElementById(id)
  const input = target?.matches('fieldset') ? target.querySelector<HTMLElement>('input') : null
  const control = input ?? target
  control?.focus()
}

watch(() => account.value?.participant?.id, () => touched.clear())
watch(notice, (text) => { if (text && !invitationsSaved.value) touched.clear() })

async function edit(entry: MwmEntry) {
  touched.clear()
  reset(entry)
  await nextTick()
  document.getElementById('entry-form')?.focus()
}

async function cancelEdit() {
  touched.clear()
  reset()
  await nextTick()
  const heading = document.getElementById('entry-form') ?? document.getElementById('submission-entries')
  heading?.focus()
}

async function reloadEdit() {
  await refreshEdit()
  if (!conflict.value) touched.clear()
}

async function checkAccountAgain() {
  retryingAccount.value = true
  try {
    await refreshAccount()
  } finally {
    retryingAccount.value = false
  }
}

async function checkWeeksAgain() {
  retryingWeeks.value = true
  try {
    await refreshWeeks()
  } finally {
    retryingWeeks.value = false
  }
}

function startUpload() {
  retryingUpload.value = status.value === 'error'
  void upload.start()
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  upload.choose(input.files?.[0] ?? null)
  input.value = ''
}
</script>

<template>
  <section id="submit" class="at-shell submit-sheet" aria-labelledby="submit-title">
    <header class="field field-yellow submit-hero">
      <div class="wrap">
        <div class="submit-hero-grid">
          <div class="submit-hero-heading">
            <NuxtLink to="/makewithmakey" class="submit-back"><span aria-hidden="true">←</span> Make with Makey</NuxtLink>
            <h1 id="submit-title" class="display">Submit a build</h1>
          </div>
          <p class="submit-hero-copy">Share your build’s public GitHub repository. You can submit one build per team per challenge week and expect a reply within {{ REVIEW_HOURS }} hours.</p>
          <div class="submit-hero-stage">
            <MwmMakey scene="mwm-buddy" class="submit-hero-makey" />
          </div>
        </div>
      </div>
    </header>

    <div class="field field-paper at-body">
      <div class="wrap">
        <MwmSteps v-if="enabled && submissions === 'open'"
          :steps="['Sign in', 'Register', 'Your build', 'In review']" :current="step" label="Submission steps" />
        <span class="visually-hidden" role="status">{{ notice }}</span>
        <span class="visually-hidden" role="status">{{ enabled && busy && !account ? 'Checking your account' : '' }}</span>

        <section v-if="enabled && submissions === 'upcoming'" class="submit-state">
          <h2>Submissions open {{ weeks[0]!.opensLabel }}</h2>
          <p>The {{ weeks[0]!.title }} warm-up opens first. Each challenge opens on its release date and accepts builds through {{ finalLabel(sprint) }}.</p>
          <NuxtLink to="/makewithmakey/challenges/0" class="key">View challenges</NuxtLink>
        </section>
        <section v-if="enabled && submissions === 'closed'" class="submit-state">
          <h2>Submissions have closed</h2>
          <p>The deadline was {{ finalLabel(sprint) }}. You can still check your entries for decisions and see earned rewards in your passport.</p>
          <NuxtLink v-if="account?.registered" to="/makewithmakey/passport" class="key">Your passport</NuxtLink>
        </section>

        <section v-if="!enabled" class="submit-state">
          <h2>Submissions are unavailable</h2>
          <p>You can still read the challenge briefs and prepare your build.</p>
          <NuxtLink to="/makewithmakey/challenges/0" class="key">View challenges</NuxtLink>
        </section>
        <section v-else-if="!account" class="submit-state submit-account-panel" :class="{ 'is-checking': busy && !retryingAccount }"
          :aria-label="busy ? 'Submission account' : undefined" :aria-busy="busy">
          <div v-if="busy" class="submit-account-skeleton">
            <LoadingSkeleton :width="18" :height="1.75" />
            <LoadingSkeleton :lines="2" :width="27" />
            <LoadingSkeleton v-if="!retryingAccount" shape="block" :width="9" :height="3" />
          </div>
          <div v-if="!accountErrors.length && !retryingAccount" class="submit-account-content" :inert="busy">
            <h2>{{ submissions === 'closed' ? 'Sign in to view your entries' : 'Sign in to submit' }}</h2>
            <p>Use Google or an email code. If you already have a sprint passport, use the account you registered with.</p>
            <NuxtLink :to="REGISTER_LINK" class="key key-red">Sign in</NuxtLink>
          </div>
          <template v-else>
            <template v-if="accountErrors.length">
              <h2>Account check failed</h2>
              <p v-for="error in accountErrors" :key="error">{{ error }}</p>
            </template>
            <button type="button" class="key key-red request-key" :disabled="busy || retryingAccount"
              :aria-busy="retryingAccount" @click="checkAccountAgain">Check again</button>
          </template>
        </section>
        <section v-else-if="!account.registered" class="submit-state submit-account-panel">
          <template v-if="windows?.registration === 'closed'">
            <h2>No sprint passport for this account</h2>
            <p>If you registered, use the account you signed up with to see your builds.</p>
          </template>
          <template v-else>
            <h2>Register for your sprint passport</h2>
            <p>Complete your one-time registration, then return here to submit a build or accept a team invite.</p>
            <NuxtLink :to="REGISTER_LINK" class="key key-red">Register</NuxtLink>
          </template>
        </section>
        <section v-else-if="account.disqualified" class="submit-state">
          <h2>Submissions are blocked</h2>
          <p>Your account is disqualified from the sprint.</p>
        </section>

        <template v-else>
          <aside v-if="!account.hasPhoto && !photoNudgeDismissed" class="submit-photo-nudge" aria-label="Passport photo">
            <p>Your maker passport has no photo yet. <NuxtLink :to="`${PASSPORT_LINK}#photo`">Add a passport photo</NuxtLink>
              (only you and the organizers see it).</p>
            <button type="button" class="submit-photo-dismiss" @click="dismissPhotoNudge">Not now</button>
          </aside>
          <div v-if="notice || step === 3" class="submit-receipt">
            <div id="submission-status" :key="notice || 'pending'" ref="noticePanel"
              class="field-blue submit-receipt-panel mwm-anchor" :class="{ 'is-entering': receiptEntering }" tabindex="-1">
              <h2 class="display-2">{{ invitationsSaved ? 'Invitations saved' : 'In review' }}</h2>
              <p v-if="invitationsSaved">Your roster changes are saved. Pending teammates will join the build when they accept.</p>
              <template v-else>
                <span class="submit-review-stamp" aria-hidden="true">In review</span>
                <p v-if="notice"><strong>{{ notice }}</strong></p>
                <p>A reviewer will respond within {{ REVIEW_HOURS }} hours. Check My entries for the decision and any reviewer notes.</p>
              </template>
            </div>
            <MwmMakey scene="mwm-stamp" class="submit-receipt-makey" />
          </div>

          <InterestSection v-if="account.invites.length || inviteErrors.length" class="submit-ledger" title="Pending invites">
            <div v-if="inviteErrors.length" class="submit-errors" role="alert">
              <p v-for="error in inviteErrors" :key="error">{{ error }}</p>
            </div>
            <ul v-if="account.invites.length" class="mwm-entries">
              <li v-for="invite in account.invites" :key="invite.entryId" class="mwm-entry">
                <p class="entry-title">{{ invite.project_title }}</p>
                <p class="entry-meta">Week {{ invite.week }} · {{ weekName(invite.week) }} · {{ invite.team_name }}</p>
                <p>Invited by {{ invite.leadName }}</p>
                <div class="mwm-keys">
                  <button type="button" class="key key-red request-key" :disabled="!!inviteRequest || !openWeeks?.includes(invite.week)"
                    :aria-busy="inviteRequest?.entryId === invite.entryId && inviteRequest.action === 'accept'"
                    @click="respond(invite.entryId, 'accept')">Accept</button>
                  <button type="button" class="key request-key" :disabled="!!inviteRequest"
                    :aria-busy="inviteRequest?.entryId === invite.entryId && inviteRequest.action === 'decline'"
                    @click="respond(invite.entryId, 'decline')">Decline</button>
                </div>
              </li>
            </ul>
            <p v-if="inviteRequest" class="submit-hint" role="status">Updating your invitation…</p>
          </InterestSection>

          <InterestSection v-if="entries.length" id="submission-entries" tabindex="-1" class="submit-ledger" title="My entries"
            subtitle="Follow the review here. Team leads can edit entries until they’re accepted or the sprint closes.">
            <ul class="mwm-entries">
              <li v-for="entry in entries" :key="entry.id" class="mwm-entry">
                <div class="entry-top">
                  <h3 class="entry-title">{{ entry.project_title }}</h3>
                  <p class="entry-chip" :class="{ 'is-accepted': entry.status === 'accepted' }">{{ statusLabel[entry.status] }}</p>
                </div>
                <p class="entry-meta">Week {{ entry.week }} · {{ weekName(entry.week) }} · {{ entry.team_name }}</p>
                <p v-if="entry.lead_id === account.participant.id">Build type · {{ entry.build_type ? BUILD_TYPE_LABELS[entry.build_type] : 'Not set' }}</p>
                <div v-if="entry.reviewer_note" class="entry-note">
                  <p><strong>Reviewer note</strong></p>
                  <p>{{ entry.reviewer_note }}</p>
                </div>
                <div v-if="entry.lead_id === account.participant.id && entry.status !== 'accepted'" class="mwm-keys">
                  <button type="button" class="key" :disabled="!!submitting || !openWeeks?.includes(entry.week)" @click="edit(entry)">Edit</button>
                </div>
              </li>
            </ul>
          </InterestSection>

          <section v-if="!openWeeks" class="submit-state">
            <template v-if="weeksLoading && !retryingWeeks">
              <h2 role="status">Checking open weeks…</h2>
              <p>The challenge schedule determines which builds you can submit.</p>
            </template>
            <template v-else>
              <h2>Couldn’t load open weeks</h2>
              <p>Try again to check which challenge weeks are accepting builds.</p>
              <button type="button" class="key key-red request-key" :disabled="retryingWeeks"
                :aria-busy="retryingWeeks" @click="checkWeeksAgain">Try again</button>
            </template>
          </section>
          <section v-else-if="!openWeeks.length && !submissions" class="submit-state">
            <h2>No weeks are open for submissions</h2>
            <p>The challenge pages show the schedule and build briefs.</p>
            <NuxtLink to="/makewithmakey/challenges/0" class="key">View challenges</NuxtLink>
          </section>
          <section v-else-if="openWeeks.length && !choices.length" class="submit-state">
            <h2>{{ editing ? 'This challenge week is closed' : 'You have a build in each open week' }}</h2>
            <p>{{ editing ? 'Return to the submission list to check your other entries.' : 'Check My entries above for the review status of each build.' }}</p>
            <button v-if="editing" type="button" class="key" @click="cancelEdit">Cancel edit</button>
          </section>

          <MwmFormSections v-else-if="choices.length" novalidate data-clarity-mask="true" aria-labelledby="entry-form"
            @input="typing" @focusout="onFieldBlur" @submit.prevent="submitBuild()">
            <div class="at-hp" aria-hidden="true">
              <label for="sub-website">Website</label>
              <input id="sub-website" v-model="form.website" type="text" tabindex="-1" autocomplete="off" />
            </div>

            <div class="entry-heading">
              <h2 id="entry-form" class="display-2 mwm-anchor" tabindex="-1">{{ editing ? 'Edit build' : 'New build' }}</h2>
              <p>{{ editing ? 'Content changes go back to review. You can also save invitation changes on their own.' : 'Start with the challenge week. Fields marked with an asterisk are required.' }}</p>
            </div>

            <InterestSection title="1. Challenge week" class="submit-section">
              <fieldset class="mwm-fieldset" v-bind="fieldAttrs('sub-weeks', true)">
                <legend class="at-legend">{{ editing ? 'Submitted for' : 'Choose an open week' }} <span class="at-req" aria-hidden="true">*</span></legend>
                <p id="sub-weeks-hint" class="submit-hint">{{ editing ? 'The challenge week stays the same when you edit a build.' : 'Choose the brief your build answers.' }}</p>
                <div class="at-choices">
                  <label v-for="week in choices" :key="week.id" class="at-choice">
                    <input v-model="form.week" type="radio" name="sub-week" :value="week.id" required />
                    <span><strong>Week {{ week.id }}</strong><span class="choice-detail">{{ week.short }}</span></span>
                  </label>
                </div>
                <p v-if="fieldError('sub-weeks')" id="sub-weeks-error" class="submit-error">{{ fieldError('sub-weeks') }}</p>
              </fieldset>
            </InterestSection>

            <InterestSection title="2. Build details" class="submit-section">
              <div class="submit-pair">
                <InterestField label="Team name" required html-for="sub-team">
                  <input v-bind="fieldAttrs('sub-team')" v-model="form.team_name" :maxlength="MAX_LEN.short" class="at-input" required />
                  <p v-if="fieldError('sub-team')" id="sub-team-error" class="submit-error">{{ fieldError('sub-team') }}</p>
                </InterestField>
                <InterestField label="Project title" required html-for="sub-title">
                  <input v-bind="fieldAttrs('sub-title')" v-model="form.project_title" :maxlength="MAX_LEN.title" class="at-input" required />
                  <p v-if="fieldError('sub-title')" id="sub-title-error" class="submit-error">{{ fieldError('sub-title') }}</p>
                </InterestField>
              </div>
              <InterestField label="Summary" required html-for="sub-summary">
                <p id="sub-summary-hint" class="submit-hint">Who is it for, and what does it do? Use 20 to {{ MAX_LEN.summary }} characters.</p>
                <textarea v-bind="fieldAttrs('sub-summary', true)" v-model="form.summary" :maxlength="MAX_LEN.summary" class="at-textarea" rows="3" required />
                <p v-if="fieldError('sub-summary')" id="sub-summary-error" class="submit-error">{{ fieldError('sub-summary') }}</p>
              </InterestField>
              <div class="submit-pair">
                <InterestField label="Build type" required html-for="sub-build-type">
                  <select v-bind="fieldAttrs('sub-build-type', true)" v-model="form.build_type" class="at-input" required>
                    <option value="" disabled>{{ editing && !editing.build_type ? 'Not set' : 'Choose a build type' }}</option>
                    <option v-for="value in BUILD_TYPES" :key="value" :value="value">{{ BUILD_TYPE_LABELS[value] }}</option>
                  </select>
                  <p v-if="fieldError('sub-build-type')" id="sub-build-type-error" class="submit-error">{{ fieldError('sub-build-type') }}</p>
                  <p id="sub-build-type-hint" class="submit-hint" :class="{ 'submit-callout': hasHardware }" role="status">
                    {{ hasHardware ? 'Hardware selected. Complete the four hardware checks in section 6.' : 'Hardware and mixed builds have four additional documentation checks.' }}
                  </p>
                </InterestField>
                <InterestField label="Total BOM cost (₹)" required html-for="sub-bom">
                  <input v-bind="fieldAttrs('sub-bom', true)" v-model="bom" class="at-input" type="text" inputmode="numeric" maxlength="12" required />
                  <p id="sub-bom-hint" class="submit-hint">Total from your bill of materials, in whole rupees. Enter 0 if there was no cost.</p>
                  <p v-if="fieldError('sub-bom')" id="sub-bom-error" class="submit-error">{{ fieldError('sub-bom') }}</p>
                </InterestField>
              </div>
            </InterestSection>

            <InterestSection title="3. Repository and links" class="submit-section">
              <InterestField label="Public GitHub repository" required html-for="sub-repo">
                <p id="sub-repo-hint" class="submit-hint">Use https://github.com/owner/repo. Include your README and build files.</p>
                <input v-bind="fieldAttrs('sub-repo', true)" v-model="form.repo_url" :maxlength="MAX_LEN.url" class="at-input" type="url" autocapitalize="none" spellcheck="false" required />
                <p v-if="fieldError('sub-repo')" id="sub-repo-error" class="submit-error">{{ fieldError('sub-repo') }}</p>
              </InterestField>
              <InterestField label="Live demo URL (optional)" html-for="sub-demo">
                <p id="sub-demo-hint" class="submit-hint">If your build has a hosted or downloadable demo, add the https:// link so reviewers can try it.</p>
                <input v-bind="fieldAttrs('sub-demo', true)" v-model="form.demo_url" :maxlength="MAX_LEN.url" class="at-input" type="url" autocapitalize="none" spellcheck="false" />
                <p v-if="fieldError('sub-demo')" id="sub-demo-error" class="submit-error">{{ fieldError('sub-demo') }}</p>
              </InterestField>
            </InterestSection>

            <InterestSection title="4. Team invites" class="submit-section"
              subtitle="Building as a duo? Invite one registered maker by passport handle. They join when they accept.">
              <fieldset v-if="pending.length" class="mwm-fieldset">
                <legend class="at-legend">Pending invitations</legend>
                <div class="at-choices one-col">
                  <label v-for="member in pending" :key="member.handle" class="at-choice">
                    <input v-model="revokeHandles" type="checkbox" :value="member.handle" />
                    <span>Withdraw invitation to @{{ member.handle }}</span>
                  </label>
                </div>
              </fieldset>
              <fieldset v-if="inviteSlots > 0" class="mwm-fieldset" v-bind="fieldAttrs('sub-invites', true)">
                <legend class="at-legend">Teammate</legend>
                <p id="sub-invites-hint" class="submit-hint">Enter their handle without the @. Leave it blank if you’re building solo.</p>
                <div class="submit-invite-grid">
                  <InterestField v-for="i in inviteSlots" :key="i" label="Teammate handle" :html-for="`sub-invite-${i}`">
                    <input :id="`sub-invite-${i}`" v-model="inviteHandles[i - 1]" :maxlength="MAX_LEN.handle" class="at-input"
                      autocapitalize="none" spellcheck="false" :aria-invalid="!!fieldError('sub-invites') || undefined"
                      :aria-describedby="fieldError('sub-invites') ? 'sub-invites-hint sub-invites-error' : 'sub-invites-hint'" />
                  </InterestField>
                </div>
                <p v-if="fieldError('sub-invites')" id="sub-invites-error" class="submit-error">{{ fieldError('sub-invites') }}</p>
              </fieldset>
              <p v-else class="submit-hint">{{ pending.length ? 'The teammate place is reserved. Withdraw the pending invite to free it.' : 'Your team is full.' }}</p>
            </InterestSection>

            <InterestSection title="5. Working demo video" class="submit-section"
              subtitle="For Weeks 1–4, link a 60 to 120 second video of your build working.">
              <InterestField :label="form.week === 0 ? 'Demo video URL (optional)' : 'Demo video URL'" :required="form.week !== null && form.week !== 0" html-for="sub-video">
                <p id="sub-video-hint" class="submit-hint">Use a public https:// link reviewers can open.</p>
                <input v-bind="fieldAttrs('sub-video', true)" v-model="form.video_url" :required="form.week !== null && form.week !== 0" :maxlength="MAX_LEN.url" class="at-input" type="url" autocapitalize="none" spellcheck="false" />
                <p v-if="fieldError('sub-video')" id="sub-video-error" class="submit-error">{{ fieldError('sub-video') }}</p>
              </InterestField>
              <div v-if="mwm.uploads || editing?.proof_video_key" class="proof" v-bind="fieldAttrs('sub-proof-section')" tabindex="-1">
                <div v-if="editing?.proof_video_key && !file" class="proof-existing">
                  <p class="submit-hint">There’s already a private video on this entry.</p>
                  <label class="at-choice">
                    <input v-model="removeProof" type="checkbox" />
                    <span>Remove the attached proof video</span>
                  </label>
                </div>
                <template v-if="mwm.uploads">
                  <p class="at-legend">Private video file (optional)</p>
                  <p id="sub-proof-hint" class="submit-hint">{{ PROOF_TYPES_LABEL }}, up to {{ PROOF_MAX_MB }} MB. Only the review team can see this file.</p>
                  <label class="proof-picker">
                    <input id="sub-proof" class="visually-hidden" type="file" :accept="PROOF_ACCEPT" :disabled="!!submitting || uploading"
                      :aria-label="file ? 'Replace private video file' : 'Choose private video file'"
                      :aria-invalid="status === 'error' || undefined"
                      :aria-describedby="message ? 'sub-proof-hint sub-proof-message' : 'sub-proof-hint'" @change="onFile" />
                    <span class="key" aria-hidden="true">{{ file ? 'Replace file' : 'Choose file' }}</span>
                  </label>
                  <div v-if="file" class="proof-row">
                    <span class="proof-name">{{ file.name }} · {{ (file.size / 1024 / 1024).toFixed(1) }} MB</span>
                    <span v-if="status === 'done'" class="proof-done">Uploaded</span>
                    <button v-else type="button" class="key key-red request-key" :disabled="form.week === null || !!submitting || uploading"
                      :aria-busy="uploading" @click="startUpload">
                      {{ status === 'error' || (uploading && retryingUpload) ? 'Retry upload' : 'Upload video' }}
                    </button>
                    <template v-if="uploading">
                      <progress class="proof-bar" max="100" :value="progress" aria-label="Video upload">{{ progress }}%</progress>
                      <span class="proof-pct" aria-hidden="true">{{ status === 'requesting' ? 'Starting…' : `${progress}%` }}</span>
                      <button type="button" class="key" @click="upload.cancel">Cancel upload</button>
                    </template>
                    <button v-else type="button" class="key" :disabled="!!submitting" @click="upload.choose(null)">Remove file</button>
                  </div>
                  <p v-if="file && form.week === null" class="submit-hint">Choose the challenge week before uploading.</p>
                  <p v-else-if="file && status === 'ready' && !message" class="submit-hint">Select Upload video to attach this file before submitting.</p>
                  <p id="sub-proof-message" :class="status === 'error' ? 'submit-error' : 'submit-hint'" role="status">{{ message }}</p>
                </template>
                <p v-if="fieldError('sub-proof-section')" id="sub-proof-section-error" class="submit-error">{{ fieldError('sub-proof-section') }}</p>
              </div>
            </InterestSection>

            <InterestSection title="6. Documentation checklist" class="submit-section">
              <a class="submit-inline-link" href="/makewithmakey/guide#document" target="_blank" rel="noopener">Read the documentation guide (opens in a new tab)</a>
              <fieldset class="mwm-fieldset">
                <legend class="at-legend">README checklist</legend>
                <p class="submit-hint">Tick each item your write-up already includes.</p>
                <div class="at-choices one-col">
                  <label v-for="item in SOFTWARE_CHECKLIST" :key="item.id" class="at-choice">
                    <input v-model="form.checklist" type="checkbox" :value="item.id" />
                    <span><strong>{{ item.section }}</strong><span class="choice-detail">{{ item.needs }}</span></span>
                  </label>
                </div>
              </fieldset>
              <Transition name="hardware" :css="view === 'running'">
                <fieldset v-if="hasHardware" class="mwm-fieldset hardware-checks" aria-describedby="sub-hardware-hint">
                  <legend class="at-legend">Hardware checklist <span class="at-req" aria-hidden="true">*</span></legend>
                  <p id="sub-hardware-hint" class="submit-hint">Confirm which files are in your repository. If you choose “Not applicable”, explain why the files aren’t needed for this build.</p>
                  <div v-for="item in HARDWARE_CHECKLIST" :key="item.id" class="hardware-item">
                    <InterestField :label="item.section" :html-for="item.id" required>
                      <p :id="`${item.id}-hint`" class="submit-hint">{{ item.needs }}</p>
                      <select v-bind="fieldAttrs(item.id, true)" v-model="hardware[item.id].state" class="at-input" required>
                        <option value="" disabled>Choose a status</option>
                        <option value="included">Included</option>
                        <option v-if="item.allowNA" value="not_applicable">Not applicable</option>
                      </select>
                      <p v-if="fieldError(item.id)" :id="`${item.id}-error`" class="submit-error">{{ fieldError(item.id) }}</p>
                    </InterestField>
                    <Transition name="hardware" :css="view === 'running'">
                      <InterestField v-if="hardware[item.id].state === 'not_applicable'" :label="`Why is this not applicable? (${item.section})`"
                        :html-for="`${item.id}-reason`" required>
                        <input v-bind="fieldAttrs(`${item.id}-reason`)" v-model="hardware[item.id].reason"
                          :maxlength="MAX_LEN.hardwareReason" class="at-input" required />
                        <p v-if="fieldError(`${item.id}-reason`)" :id="`${item.id}-reason-error`" class="submit-error">{{ fieldError(`${item.id}-reason`) }}</p>
                      </InterestField>
                    </Transition>
                  </div>
                </fieldset>
              </Transition>
              <fieldset class="mwm-fieldset">
                <legend class="at-legend">AI use</legend>
                <label class="at-choice">
                  <input v-model="form.ai_used" type="checkbox" />
                  <span>I used AI tools in this build or its write-up</span>
                </label>
              </fieldset>
              <InterestField v-if="form.ai_used" label="AI disclosure" required html-for="sub-ai">
                <p id="sub-ai-hint" class="submit-hint">Which tools did you use, and what did you use them for?</p>
                <textarea v-bind="fieldAttrs('sub-ai', true)" v-model="form.ai_disclosure" :maxlength="MAX_LEN.long" class="at-textarea" rows="3" required />
                <p v-if="fieldError('sub-ai')" id="sub-ai-error" class="submit-error">{{ fieldError('sub-ai') }}</p>
              </InterestField>
            </InterestSection>

            <InterestSection title="7. Permissions" class="submit-section" subtitle="Choose how we may share your build. Both permissions are optional.">
              <fieldset class="mwm-fieldset">
                <legend class="visually-hidden">Permission to list or feature your build</legend>
                <p v-if="account.participant.under18" class="submit-hint">This build stays off the public listing if a teammate is under 18.</p>
                <div class="at-choices one-col">
                  <label v-if="!account.participant.under18" class="at-choice">
                    <input v-model="form.public_listing_consent" type="checkbox" />
                    <span>You may list this build once it’s accepted and every teammate has agreed to be listed.</span>
                  </label>
                  <label class="at-choice">
                    <input v-model="form.feature_consent" type="checkbox" />
                    <span>You may feature this build at Maker Faire Kochi.</span>
                  </label>
                </div>
              </fieldset>
            </InterestSection>

            <InterestSection title="8. Review and submit" class="submit-section"
              subtitle="Check your challenge, project and links before sending them to the review team.">
              <dl class="submit-summary">
                <div><dt>Challenge</dt><dd>{{ form.week === null ? 'Choose a week' : `Week ${form.week} · ${weekName(form.week)}` }}</dd></div>
                <div><dt>Build type</dt><dd>{{ form.build_type ? BUILD_TYPE_LABELS[form.build_type] : 'Choose a type' }}</dd></div>
                <div><dt>Project title</dt><dd>{{ form.project_title.trim() || 'Add a project title' }}</dd></div>
                <div><dt>Team</dt><dd>{{ form.team_name.trim() || 'Add a team name' }}</dd></div>
                <div><dt>BOM cost (₹)</dt><dd>{{ bom.trim() || 'Add the total cost' }}</dd></div>
                <div>
                  <dt>Permissions</dt>
                  <dd v-if="!account.participant.under18 && form.public_listing_consent">Public listing</dd>
                  <dd v-if="form.feature_consent">Feature at the Faire</dd>
                  <dd v-if="!form.feature_consent && (account.participant.under18 || !form.public_listing_consent)">None selected</dd>
                </div>
                <div class="summary-wide"><dt>GitHub repository</dt><dd>{{ form.repo_url.trim() || 'Add a repository' }}</dd></div>
                <div v-if="form.demo_url.trim()" class="summary-wide"><dt>Live demo</dt><dd>{{ form.demo_url.trim() }}</dd></div>
                <div v-if="form.video_url.trim()" class="summary-wide"><dt>Public video</dt><dd>{{ form.video_url.trim() }}</dd></div>
                <div v-if="mwm.uploads || editing?.proof_video_key" class="summary-wide"><dt>Private proof video</dt><dd>{{ proofSummary }}</dd></div>
                <div class="summary-wide">
                  <dt>Team invitations</dt>
                  <dd v-if="invitesToSend.length">Invite {{ invitesToSend.map((handle) => '@' + handle).join(', ') }}</dd>
                  <dd v-if="revokeHandles.length">Withdraw {{ revokeHandles.map((handle) => '@' + handle).join(', ') }}</dd>
                  <dd v-if="!rosterChanged">No invitation changes</dd>
                </div>
                <div class="summary-wide">
                  <dt>Documentation</dt>
                  <dd>{{ form.checklist.length }} of {{ SOFTWARE_CHECKLIST.length }} README items checked<span v-if="hasHardware"> · {{ hardwareAnswered }} of {{ HARDWARE_CHECKLIST.length }} hardware checks answered</span></dd>
                </div>
              </dl>
              <div v-if="summaryIssues.length" ref="errorSummary" class="submit-errors mwm-anchor" id="submission-errors"
                tabindex="-1" role="region" aria-labelledby="submission-errors-title">
                <h3 id="submission-errors-title">{{ conflict ? 'This entry needs a refresh' : 'Check your submission' }}</h3>
                <ul>
                  <li v-for="(issue, i) in summaryIssues" :key="i">
                    <a v-if="issue.target" class="submit-inline-link" :href="`#${issue.target}`" @click.prevent="focusField(issue.target)">{{ issue.message }}</a>
                    <span v-else>{{ issue.message }}</span>
                  </li>
                </ul>
                <p v-if="conflict" class="submit-hint">Refreshing loads the latest saved version and clears this draft.</p>
                <button v-if="conflict" type="button" class="key request-key" :disabled="busy" :aria-busy="busy" @click="reloadEdit">Refresh entry</button>
              </div>
              <div class="mwm-keys submit-actions">
                <button class="key key-red at-submit request-key" type="submit" :disabled="!!submitting || uploading || conflict"
                  :aria-busy="submitting === 'build' || submitting === 'edit'">
                  {{ submitting === 'edit' || editing ? 'Submit changes' : 'Submit build' }}
                </button>
                <span class="visually-hidden" role="status">{{ submitting === 'invitations' ? 'Saving invitations…' : submitting ? 'Sending your build…' : '' }}</span>
                <button v-if="editing && (rosterChanged || submitting === 'invitations')" class="key request-key" type="button"
                  :disabled="!!submitting || uploading || conflict" :aria-busy="submitting === 'invitations'"
                  @click="submitBuild(true)">Save invitations only</button>
                <button v-if="editing" class="key" type="button" :disabled="!!submitting" @click="cancelEdit">Cancel edit</button>
              </div>
            </InterestSection>
          </MwmFormSections>
        </template>
      </div>
    </div>
  </section>
</template>
<style scoped src="../../interest/components/form-sheet.css"></style>
<style scoped>
.submit-sheet {
  --submit-space: 1.5rem;
  overflow-wrap: anywhere;
}

.submit-hero {
  padding-block: 0.5rem clamp(1.25rem, 4vw, 3.5rem);
}

.submit-hero-grid {
  display: grid;
  grid-template: 'heading scene' auto 'copy scene' auto / minmax(0, 1fr) minmax(0, 15rem);
  column-gap: clamp(1rem, 4vw, 4rem);
  row-gap: 0.75rem;
  align-items: end;
}

.submit-hero-heading {
  grid-area: heading;
  container-type: inline-size;
}

.submit-back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: max(44px, 2.75rem);
  color: var(--field-blue);
  font-size: 0.875rem;
  text-underline-offset: 0.2em;
}

.submit-back:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }
.submit-hero-heading .display { font-size: min(6rem, 14cqi); text-wrap: balance; }

.submit-hero-copy {
  grid-area: copy;
  align-self: start;
  max-width: 54ch;
  margin: 0;
  font-size: clamp(1rem, 1.5vw, 1.25rem);
  line-height: 1.5;
}

.submit-hero-stage {
  grid-area: scene;
}

.submit-hero-stage .submit-hero-makey,
.submit-receipt .submit-receipt-makey { width: 100%; }

.submit-state,
.entry-heading {
  container-type: inline-size;
  max-width: var(--field-w);
  display: grid;
  justify-items: start;
  gap: 0.75rem;
}

.submit-state {
  padding: clamp(1rem, 3vw, 2rem);
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
}

.submit-account-panel {
  min-block-size: 13rem;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}

.submit-account-content,
.submit-account-skeleton {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  align-content: start;
  gap: inherit;
  inline-size: 100%;
}

.submit-account-panel.is-checking > div { grid-area: 1 / 1; }
.submit-account-panel.is-checking .submit-account-content { visibility: hidden; }

.submit-state h2,
.entry-heading .display-2 {
  margin: 0;
  font: 400 min(var(--pn-d3), 9cqi)/var(--lh-display) var(--font-panel);
  text-transform: uppercase;
  text-wrap: balance;
}

.submit-state p,
.entry-heading p { max-width: 56ch; margin: 0; }
.submit-state .key { margin-top: 0.25rem; }

.submit-photo-nudge {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  max-width: var(--field-w);
  padding: 0.5rem 0.875rem;
  border-inline-start: 0.1875rem solid var(--field-blue);
  background: var(--color-white);
}
.submit-photo-nudge p { margin: 0; max-width: 56ch; }
.submit-photo-nudge a { color: var(--field-blue); text-underline-offset: 0.18em; }
.submit-photo-dismiss {
  min-height: max(44px, 2.75rem);
  padding: 0 0.25rem;
  border: 0;
  background: transparent;
  color: var(--pn-ink);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
.submit-photo-dismiss:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }

.entry-heading {
  max-width: none;
  gap: 0.5rem;
  margin-bottom: var(--submit-space);
}

.submit-sheet :deep(.at-section.submit-section),
.submit-sheet :deep(.at-section.submit-ledger) {
  padding-block: clamp(1.25rem, 3.5vw, 2.75rem);
  border-top: 0.125rem solid var(--pn-ink);
}

.submit-sheet :deep(.at-section-body) {
  display: grid;
  gap: var(--submit-space);
  max-width: var(--field-w);
}

.submit-sheet :deep(.at-field),
.submit-sheet :deep(.mwm-fieldset) { margin: 0; min-width: 0; }
.submit-sheet :deep(.at-legend) { margin-bottom: 0.375rem; }
.submit-sheet :deep(.at-req) { color: var(--field-blue); }
.submit-sheet .at-input,
.submit-sheet .at-choice { min-height: max(44px, 3.25rem); }
.submit-sheet .at-textarea { min-height: 6.5rem; }
.submit-sheet .at-submit { min-width: min(14rem, 100%); }
.submit-sheet .key {
  min-height: max(44px, 3rem);
  min-width: max(44px, 2.75rem);
  max-width: 100%;
  line-height: 1.25;
}
.submit-sheet .at-submit { min-height: max(44px, 3.5rem); }
.submit-sheet .key:disabled { box-shadow: none; cursor: default; opacity: 0.65; }

.submit-pair,
.submit-invite-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  align-items: start;
  gap: var(--submit-space) 1rem;
}

.submit-invite-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
}

.submit-hint,
.submit-error {
  margin: 0;
  line-height: 1.45;
  font-size: 1rem;
}

.submit-hint { color: var(--pn-label); }
.mwm-fieldset > .submit-hint { margin-bottom: 0.75rem; }
.mwm-fieldset > .submit-error { margin-top: 0.75rem; }
.choice-detail { display: block; margin-top: 0.2rem; }

.submit-callout,
.submit-error {
  border-inline-start: 0.1875rem solid var(--field-blue);
  padding-inline-start: 0.75rem;
  color: var(--pn-ink);
}

.submit-error { font-weight: 600; }
.proof p:empty { display: none; }

.submit-sheet :is(.at-input, .at-textarea)[aria-invalid='true'] {
  border-color: var(--field-blue);
  box-shadow: inset 0 -0.1875rem 0 var(--field-blue);
}

.submit-sheet :is(input, select, textarea, fieldset, .proof, .entry-heading h2, .submit-ledger, .submit-errors) {
  scroll-margin-top: calc(var(--sheet-bar-h, 4rem) + 1rem);
}

.submit-inline-link {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
  color: var(--field-blue);
  font-weight: 600;
  text-underline-offset: 0.2em;
}

.submit-sheet :is(.submit-inline-link, [tabindex='-1']):focus-visible,
.proof-picker:has(input:focus-visible) .key {
  outline: 0.125rem solid var(--focus-ring);
  outline-offset: 0.1875rem;
}

.submit-receipt .submit-receipt-panel:focus-visible { outline-color: var(--field-blue); }

.submit-receipt {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 12rem);
  align-items: center;
  gap: clamp(1rem, 3vw, 2.5rem);
  max-width: 64rem;
  margin-bottom: var(--submit-space);
}

.submit-receipt-panel {
  container-type: inline-size;
  display: grid;
  gap: 0.75rem;
  padding: clamp(1.25rem, 4vw, 2.5rem);
}

.submit-receipt-panel .display-2 { font-size: min(var(--pn-d2), 10cqi); }
.submit-receipt-panel p { max-width: 52ch; margin: 0; }
.submit-review-stamp {
  justify-self: start;
  padding: 0.25rem 0.55rem;
  border: 0.125rem solid currentColor;
  color: var(--field-yellow);
  font: 400 min(1rem, 5cqi) / var(--lh-display) var(--font-panel);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  transform: rotate(-6deg);
}
.submit-receipt-makey { align-self: end; border-bottom: 0.125rem solid var(--field-blue); }

.mwm-entries {
  display: grid;
  gap: 0.75rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.mwm-entry {
  display: grid;
  gap: 0.5rem;
  min-width: 0;
  padding: clamp(0.875rem, 2vw, 1.25rem);
  background: var(--color-white);
  border: 0.125rem solid var(--pn-ink);
}

.entry-top { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.5rem 1rem; }
.mwm-entry p { margin: 0; }
.entry-title { margin: 0; font: 700 1.125rem/1.4 var(--font-readout); }
.entry-meta { color: var(--pn-label); }
.entry-note { padding-inline-start: 0.75rem; border-inline-start: 0.125rem solid var(--field-blue); }
.entry-chip {
  padding: 0.2rem 0.5rem;
  color: var(--pn-ink);
  border: 0.0625rem solid currentColor;
  font-size: 0.875rem;
  font-weight: 600;
}

.entry-chip.is-accepted,
.proof-done {
  color: var(--on-blue);
  background: var(--field-blue);
  border-color: var(--field-blue);
}

.proof,
.hardware-item + .hardware-item {
  border-top: 0.0625rem solid var(--pn-ink);
  padding-top: 1rem;
}

.proof,
.proof-existing,
.hardware-item { display: grid; gap: 0.75rem; }
.hardware-item + .hardware-item { margin-top: 1rem; }

.hardware-checks {
  padding: 0.875rem 1rem 1rem;
  border: 0.125rem solid var(--field-blue);
}

.hardware-checks > legend { padding-inline: 0.4rem; }
.proof .at-legend { margin: 0; }

.proof-picker { position: relative; justify-self: start; max-width: 100%; }
.proof-picker:has(input:disabled) .key { opacity: 0.65; pointer-events: none; }

.proof-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding: 0.875rem;
  border: 0.0625rem solid var(--pn-ink);
}

.proof-name { flex-basis: 100%; min-width: 0; font-weight: 600; }

.proof-bar {
  flex: 1 1 7rem;
  max-width: 100%;
  height: 0.875rem;
  accent-color: var(--field-blue);
}

.proof-pct { font-variant-numeric: tabular-nums; }
.proof-done { padding: 0.3rem 0.6rem; font-weight: 600; }

.submit-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.0625rem;
  margin: 0;
  padding: 0.0625rem;
  color: var(--pn-ink);
  background: var(--pn-ink);
}

.submit-summary > div { min-width: 0; padding: 0.75rem 1rem; background: var(--color-white); }
.submit-summary .summary-wide { grid-column: 1 / -1; }
.submit-summary dt { font-size: 0.875rem; color: var(--pn-label); }
.submit-summary dd { margin: 0.2rem 0 0; font-weight: 600; }

.submit-errors {
  padding: 1rem;
  background: var(--color-white);
  border: 0.125rem solid var(--field-blue);
}

.submit-errors :is(h3, p, ul) { margin: 0; }
.submit-errors ul { padding-inline-start: 1.25rem; margin-top: 0.5rem; }
.submit-errors ul + p { margin-top: 0.75rem; }
.submit-errors .key { margin-top: 0.75rem; }

@media (max-width: 900px), (max-height: 520px) {
  .submit-sheet :deep(.at-section) { row-gap: 1rem; }
  .submit-sheet :deep(.at-section-head) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: baseline;
    column-gap: 0.75rem;
  }
  .submit-sheet :deep(.at-section-title) { grid-column: 1 / -1; font-size: min(var(--pn-d3), 6.8cqi); text-wrap: pretty; }
  .submit-sheet :deep(.at-num + .at-section-title) { grid-column: 2; }
  .submit-sheet :deep(.at-section-sub) { grid-column: 1 / -1; margin-top: 0.375rem; }
  .submit-sheet :deep(.at-num) { margin: 0; font-size: 2rem; }
}

@media (max-width: 640px) {
  .submit-hero-grid {
    grid-template: 'heading scene' auto 'copy copy' auto / minmax(0, 1fr) minmax(0, min(23%, 6rem));
  }
  .submit-sheet .submit-receipt { grid-template-columns: minmax(0, 1fr) minmax(0, min(20%, 5rem)); gap: 0.75rem; }
  .submit-summary { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 42rem) {
  .submit-sheet .submit-invite-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
<style>
html:not([data-motion='running']) .submit-sheet :is(.key, .at-input, .at-textarea, .at-choice) {
  transition: none;
}

html:not([data-motion='running']) .submit-sheet .key:is(:active, .is-down) {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .submit-sheet .key:is(:active, .is-down) { transform: none; }
}

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .submit-sheet .hardware-enter-active {
    transform-origin: top;
    animation: mwm-hardware-open 250ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .submit-sheet .submit-receipt-panel.is-entering {
    animation: mwm-field-rise 320ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .submit-sheet .is-entering .submit-review-stamp {
    animation: mwm-review-press 350ms var(--ease-out, ease-out) 300ms backwards;
  }
}
@keyframes mwm-hardware-open {
  from { opacity: 0; transform: scaleY(0.9) translateY(-0.2rem); }
}
@keyframes mwm-review-press {
  from { opacity: 0; transform: translateY(-0.35rem) rotate(-6deg) scale(1.45); }
  65% { opacity: 1; transform: rotate(-6deg) scale(0.95); }
  to { opacity: 1; transform: rotate(-6deg); }
}
</style>
