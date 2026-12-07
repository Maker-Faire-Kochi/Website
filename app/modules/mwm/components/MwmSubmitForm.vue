<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import MwmSprintNav from './MwmSprintNav.vue'
import MwmSteps from './MwmSteps.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { HARDWARE_CHECKLIST, SOFTWARE_CHECKLIST, WEEKS } from '~~/shared/mwm/schedule'
import { BUILD_TYPES, BUILD_TYPE_LABELS, type EntryStatus } from '~~/shared/mwm/types'
import { MAX_LEN } from '~~/shared/mwm/validate'
import InterestField from '~/modules/interest/components/InterestField.vue'
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { useChallengeFeed } from '../composables/useChallengeFeed'
import { REGISTER_LINK, useMwmAccount, type MwmEntry } from '../composables/useMwmAccount'
import { useMwmConfig } from '../composables/useMwmConfig'
import { useMwmMood } from '../composables/useMwmMood'
import { PROOF_ACCEPT, PROOF_MAX_MB, PROOF_TYPES_LABEL } from '../composables/useProofUpload'
import { useSubmitForm } from '../composables/useSubmitForm'

const mwm = useMwmConfig()
const { account, enabled, busy, openWeeks } = useMwmAccount()
const { refresh: refreshWeeks, pending: weeksLoading } = useChallengeFeed()
const {
  form, bom, inviteHandles, revokeHandles, pending, inviteSlots, submitting, editing, entries, choices,
  errors, conflict, notice, inviteBusy, inviteErrors, removeProof, upload, hardware, hasHardware, rosterChanged,
  reset, respond, refreshEdit, submit,
} = useSubmitForm()
const { file, status, progress, message, busy: uploading } = upload
const typing = useMwmMood()

const statusLabel: Record<EntryStatus, string> = {
  pending_review: 'Pending review', accepted: 'Accepted', requires_action: 'Needs changes', rejected: 'Rejected',
}
// 0 sign in, 1 register, 2 your build, 3 in review (something is waiting on a reviewer).
const step = computed(() => !account.value ? 0 : !account.value.registered ? 1
  : account.value.entries.some((entry) => entry.status === 'pending_review') ? 3 : 2)
// A saved build: bring the "In review" panel into view (the form above it has just reset).
const noticePanel = ref<HTMLElement | null>(null)
watch(notice, async (text) => {
  if (!text) return
  await nextTick()
  noticePanel.value?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  noticePanel.value?.focus({ preventScroll: true })
})
const weekName = (id: number) => WEEKS.find((week) => week.id === id)?.title ?? ''

async function edit(entry: MwmEntry) {
  reset(entry)
  await nextTick()
  document.getElementById('entry-form')?.focus()
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  upload.choose(input.files?.[0] ?? null)
  input.value = ''
}
</script>

<template>
  <section id="submit" class="at-shell" aria-labelledby="submit-title">
    <header class="field field-yellow at-hero mwm-page-hero">
      <div class="wrap">
        <MwmSprintNav />
        <div class="at-hero-in">
          <div class="at-title-box">
            <h1 id="submit-title" class="display at-title sub-title">Submit a build</h1>
          </div>
          <div class="mwm-hero-side">
            <p class="lede at-lede">One entry per team per challenge, linked to its public GitHub repository. A reviewer answers within 72 hours. You can edit an entry until it is accepted or the sprint closes.</p>
            <MwmMakey scene="mwm-buddy" class="mwm-hero-makey" />
          </div>
        </div>
      </div>
    </header>

    <div v-if="enabled" class="field field-paper at-body">
      <div class="wrap">
        <MwmSteps :steps="['Sign in', 'Register', 'Your build', 'In review']" :current="step" label="Submission steps" />
        <p v-if="busy && !account" class="mwm-notice" role="status">Checking your account…</p>
        <template v-else-if="!account || !account.registered">
          <p class="mwm-notice">{{ account ? 'Register once, then come back here to submit.' : 'Sign in and register first: it takes a minute.' }}</p>
          <NuxtLink :to="REGISTER_LINK" class="key key-red">{{ account ? 'Register first' : 'Sign in to submit' }}</NuxtLink>
        </template>
        <p v-else-if="account.disqualified" class="mwm-notice">Your account is disqualified from the sprint.</p>

        <template v-else>
          <InterestSection v-if="account.invites.length || inviteErrors.length" title="Pending invites">
            <div v-if="inviteErrors.length" class="at-errors" role="alert">
              <p v-for="error in inviteErrors" :key="error">{{ error }}</p>
            </div>
            <ul class="mwm-entries">
              <li v-for="invite in account.invites" :key="invite.entryId" class="mwm-entry">
                <p class="entry-title">{{ invite.team_name }} · {{ invite.project_title }}</p>
                <p class="entry-meta">Week {{ invite.week }} · {{ weekName(invite.week) }} · Invited by {{ invite.leadName }}</p>
                <div class="mwm-keys">
                  <button type="button" class="key key-red" :disabled="inviteBusy" @click="respond(invite.entryId, 'accept')">Accept</button>
                  <button type="button" class="key" :disabled="inviteBusy" @click="respond(invite.entryId, 'decline')">Decline</button>
                </div>
              </li>
            </ul>
          </InterestSection>

          <InterestSection title="My entries">
            <p v-if="!entries.length" class="mwm-notice">You haven’t submitted or joined any builds yet.</p>
            <ul v-else class="mwm-entries">
              <li v-for="entry in entries" :key="entry.id" class="mwm-entry">
                <p class="entry-title">{{ entry.project_title }}</p>
                <p class="entry-meta">Week {{ entry.week }} · {{ weekName(entry.week) }} · {{ entry.team_name }}</p>
                <p class="entry-chip" :class="{ 'is-accepted': entry.status === 'accepted' }">{{ statusLabel[entry.status] }}</p>
                <p v-if="entry.lead_id === account.participant.id">Build type · {{ entry.build_type ? BUILD_TYPE_LABELS[entry.build_type] : 'Not set' }}</p>
                <p>{{ entry.week === 0 ? 'Warm-up · no on-time window' : entry.on_time ? 'Submitted on time' : 'Submitted after the on-time window' }}</p>
                <p v-if="entry.reviewer_note"><strong>Reviewer note</strong> · {{ entry.reviewer_note }}</p>
                <div v-if="entry.lead_id === account.participant.id && entry.status !== 'accepted'" class="mwm-keys">
                  <button type="button" class="key" :disabled="submitting || !openWeeks?.includes(entry.week)" @click="edit(entry)">Edit</button>
                </div>
              </li>
            </ul>
          </InterestSection>

          <!-- Makey stands beside the panel, not in it: an opaque panel would hide the canvas behind the page. -->
          <div v-if="notice" class="mwm-submitted-row">
            <div ref="noticePanel" class="field-blue at-thanks mwm-submitted" role="status" tabindex="-1">
              <p class="mwm-issued-stamp" aria-hidden="true">{{ notice === 'Invitations saved.' ? 'Saved' : 'In review' }}</p>
              <p class="mwm-submitted-text">{{ notice }}</p>
              <p>A reviewer answers within 72 hours. Accepted builds earn a stamp in your passport.</p>
            </div>
            <MwmMakey scene="mwm-stamp" class="mwm-submitted-makey" />
          </div>
          <p v-if="!openWeeks" class="mwm-notice">
            Open weeks are temporarily unavailable.
            <button type="button" class="key" :disabled="weeksLoading" @click="refreshWeeks()">Try again</button>
          </p>
          <p v-else-if="!openWeeks.length" class="mwm-notice">No challenge weeks are open for submissions.</p>
          <p v-else-if="!choices.length" class="mwm-notice">You already have a build in each open week.</p>

          <form v-else novalidate data-clarity-mask="true" @input="typing" @submit.prevent="submit()">
            <div class="at-hp" aria-hidden="true">
              <label for="sub-website">Website</label>
              <input id="sub-website" v-model="form.website" type="text" tabindex="-1" autocomplete="off" />
            </div>

            <div class="entry-heading">
              <h3 id="entry-form" class="display-2 mwm-anchor" tabindex="-1">{{ editing ? 'Edit build' : 'New build' }}</h3>
            </div>
            <InterestSection title="1. The entry">
              <MwmMakey scene="mwm-buddy" small class="mwm-form-buddy" />
              <div class="mwm-buddy-fields">
                <fieldset class="mwm-fieldset">
                  <legend class="at-legend">Challenge week <span class="at-req" aria-hidden="true">*</span></legend>
                  <div class="at-choices">
                    <label v-for="week in choices" :key="week.id" class="at-choice">
                      <input v-model="form.week" type="radio" name="sub-week" :value="week.id" required />
                      <span><strong>Week {{ week.id }}</strong> · {{ week.short }}</span>
                    </label>
                  </div>
                </fieldset>
                <InterestField label="Team name" required html-for="sub-team">
                  <input id="sub-team" v-model="form.team_name" :maxlength="MAX_LEN.short" class="at-input" required />
                </InterestField>
                <InterestField label="Project title" required html-for="sub-title">
                  <input id="sub-title" v-model="form.project_title" :maxlength="MAX_LEN.title" class="at-input" required />
                </InterestField>
                <InterestField label="Summary" hint="Who is it for, and what does it do?" required html-for="sub-summary">
                  <textarea id="sub-summary" v-model="form.summary" :maxlength="MAX_LEN.summary" class="at-textarea" rows="3" required />
                </InterestField>
              </div>
            </InterestSection>

            <InterestSection title="2. The build">
              <InterestField label="Build type" required html-for="sub-build-type">
                <select id="sub-build-type" v-model="form.build_type" class="at-input" required>
                  <option value="" disabled>{{ editing && !editing.build_type ? 'Not set' : 'Choose a build type' }}</option>
                  <option v-for="value in BUILD_TYPES" :key="value" :value="value">{{ BUILD_TYPE_LABELS[value] }}</option>
                </select>
              </InterestField>
              <InterestField label="Public GitHub repository" hint="Use https://github.com/owner/repo. Include your README and build files." required html-for="sub-repo">
                <input id="sub-repo" v-model="form.repo_url" :maxlength="MAX_LEN.url" class="at-input" type="url" required />
              </InterestField>
              <InterestField label="Demo URL" hint="Optional. A public https:// link to a live demo." html-for="sub-demo">
                <input id="sub-demo" v-model="form.demo_url" :maxlength="MAX_LEN.url" class="at-input" type="url" />
              </InterestField>
              <InterestField label="Total BOM cost (₹)" hint="The total from your bill of materials, in whole rupees." required html-for="sub-bom">
                <input id="sub-bom" v-model="bom" class="at-input bom" type="text" inputmode="numeric" maxlength="12" required />
              </InterestField>

              <InterestField label="Video URL" hint="Optional. Use an https:// link to 60 to 120 seconds of the build working." html-for="sub-video">
                <input id="sub-video" v-model="form.video_url" :maxlength="MAX_LEN.url" class="at-input" type="url" />
              </InterestField>
              <div v-if="mwm.uploads || editing?.proof_video_key" class="proof">
                <label v-if="editing?.proof_video_key && !file" class="at-choice">
                  <input v-model="removeProof" type="checkbox" />
                  <span>Remove the attached proof video</span>
                </label>
                <template v-if="mwm.uploads">
                  <label class="at-legend" for="sub-proof">
                    Proof video <span class="proof-opt">(optional)</span>
                    <span class="at-legend-hint">{{ PROOF_TYPES_LABEL }}, up to {{ PROOF_MAX_MB }} MB. Private to the review team.</span>
                  </label>
                  <input id="sub-proof" class="proof-file" type="file" :accept="PROOF_ACCEPT" :disabled="submitting || uploading" @change="onFile" />
                  <div v-if="file" class="proof-row">
                    <span class="proof-name">{{ file.name }} · {{ (file.size / 1024 / 1024).toFixed(1) }} MB</span>
                    <template v-if="uploading">
                      <progress class="proof-bar" max="100" :value="progress" aria-label="Upload progress">{{ progress }}%</progress>
                      <span class="proof-pct" aria-hidden="true">{{ status === 'requesting' ? 'Starting…' : `${progress}%` }}</span>
                      <button type="button" class="key" @click="upload.cancel">Cancel</button>
                    </template>
                    <template v-else>
                      <span v-if="status === 'done'" class="proof-done">Uploaded</span>
                      <button v-else type="button" class="key key-red" :disabled="form.week === null || submitting" @click="upload.start">
                        {{ status === 'error' ? 'Retry upload' : 'Upload video' }}
                      </button>
                      <button type="button" class="key" :disabled="submitting" @click="upload.choose(null)">Remove</button>
                    </template>
                  </div>
                  <p v-if="file && form.week === null" class="proof-msg">Choose the challenge week before uploading.</p>
                  <p v-if="message" class="proof-msg" role="status">{{ message }}</p>
                </template>
              </div>
            </InterestSection>

            <InterestSection title="3. Documentation">
              <a href="#document">Read the documentation guide</a>
              <fieldset class="mwm-fieldset">
                <legend class="at-legend">Check what your write-up includes</legend>
                <div class="at-choices one-col">
                  <label v-for="item in SOFTWARE_CHECKLIST" :key="item.id" class="at-choice">
                    <input v-model="form.checklist" type="checkbox" :value="item.id" />
                    <span><strong>{{ item.section }}</strong><br />{{ item.needs }}</span>
                  </label>
                </div>
              </fieldset>
              <fieldset v-if="hasHardware" class="mwm-fieldset">
                <legend class="at-legend">Hardware checklist</legend>
                <template v-for="item in HARDWARE_CHECKLIST" :key="item.id">
                  <InterestField :label="item.section" :hint="item.needs" :html-for="item.id" required>
                    <select :id="item.id" v-model="hardware[item.id].state" class="at-input" required>
                      <option value="" disabled>Choose a status</option>
                      <option value="included">Included</option>
                      <option v-if="item.allowNA" value="not_applicable">Not applicable</option>
                    </select>
                  </InterestField>
                  <InterestField v-if="hardware[item.id].state === 'not_applicable'" label="Why is this not applicable?"
                    :html-for="`${item.id}-reason`" required>
                    <input :id="`${item.id}-reason`" v-model="hardware[item.id].reason" :maxlength="MAX_LEN.hardwareReason" class="at-input" required />
                  </InterestField>
                </template>
              </fieldset>
              <fieldset class="mwm-fieldset">
                <legend class="at-legend">AI use</legend>
                <div class="at-choices one-col">
                  <label class="at-choice">
                    <input v-model="form.ai_used" type="checkbox" />
                    <span>I used AI tools in this build or its write-up</span>
                  </label>
                </div>
              </fieldset>
              <InterestField v-if="form.ai_used" label="AI disclosure" hint="Which tools did you use, and what did you use them for?" required html-for="sub-ai">
                <textarea id="sub-ai" v-model="form.ai_disclosure" :maxlength="MAX_LEN.long" class="at-textarea" rows="3" required />
              </InterestField>
            </InterestSection>

            <InterestSection title="4. Teammates" subtitle="Invite registered makers by passport handle. They count toward the team after they accept.">
              <fieldset v-if="pending.length" class="mwm-fieldset">
                <legend class="at-legend">Pending invitations</legend>
                <div class="at-choices one-col">
                  <label v-for="member in pending" :key="member.handle" class="at-choice">
                    <input v-model="revokeHandles" type="checkbox" :value="member.handle" />
                    <span>Withdraw invitation to @{{ member.handle }}</span>
                  </label>
                </div>
              </fieldset>
              <InterestField v-for="i in inviteSlots" :key="i" :label="`Teammate handle ${i}`" :html-for="`sub-invite-${i}`">
                <input :id="`sub-invite-${i}`" v-model="inviteHandles[i - 1]" :maxlength="MAX_LEN.handle" class="at-input" autocapitalize="none" spellcheck="false" />
              </InterestField>
              <p v-if="!inviteSlots && !pending.length" class="mwm-notice">Your team has four confirmed makers.</p>
            </InterestSection>

            <InterestSection title="5. Consent">
              <fieldset class="mwm-fieldset">
                <legend class="visually-hidden">Permission to list or feature your build</legend>
                <div class="at-choices one-col">
                  <p v-if="account.participant.under18" class="at-legend-hint">This build stays off the public listing if a teammate is under 18.</p>
                  <label v-else class="at-choice">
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

            <div class="at-end">
              <div class="at-end-col">
                <div v-if="errors.length" class="at-errors" role="alert">
                  <p v-for="error in errors" :key="error">{{ error }}</p>
                  <button v-if="conflict" type="button" class="key" :disabled="busy" @click="refreshEdit">Refresh</button>
                </div>
                <div class="mwm-keys">
                  <button class="key key-red at-submit" type="submit" :disabled="submitting || uploading || conflict">
                    {{ submitting ? 'Sending…' : uploading ? 'Uploading video…' : editing ? 'Submit changes' : 'Submit build' }}
                  </button>
                  <button v-if="editing && rosterChanged" class="key" type="button" :disabled="submitting || uploading || conflict" @click="submit(true)">Save invitations only</button>
                  <button v-if="editing" class="key" type="button" :disabled="submitting" @click="reset()">Cancel edit</button>
                </div>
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
html:is([data-motion='paused'], [data-motion='reduced']) .mwm-submitted .mwm-issued-stamp { animation: none; }
</style>
<style scoped src="./mwm-form.css"></style>
<style scoped>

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
.mwm-page-hero .wrap { display: grid; gap: clamp(1.5rem, 4vw, 2.5rem); }
/* Makey stands beside the lede at a fixed size, so the title keeps the first screen. */
.mwm-hero-side { display: flex; align-items: flex-end; gap: clamp(1rem, 3vw, 2rem); }
.mwm-hero-side .at-lede { flex: 1 1 18rem; min-width: 0; }
.mwm-hero-makey { flex: 0 0 auto; width: clamp(8rem, 13vw, 12.5rem) !important; }
@media (max-width: 900px) {
  .mwm-hero-side { flex-wrap: wrap; }
  .mwm-hero-makey { width: min(11rem, 40vw) !important; margin-inline: auto; }
}

.mwm-submitted-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: clamp(1rem, 4vw, 3rem); }
.mwm-submitted { position: relative; display: grid; gap: 0.75rem; margin-top: 0; }
.mwm-submitted-text { font-family: var(--font-panel); font-size: min(var(--pn-d3), 7cqi) !important; line-height: var(--lh-display) !important; color: var(--on-blue-display); text-transform: uppercase; padding-right: 8rem; }
.mwm-submitted p:not(.mwm-issued-stamp) { margin: 0; }
.mwm-submitted-makey { width: clamp(11rem, 20vw, 18rem) !important; }
.mwm-issued-stamp {
  position: absolute;
  top: 1rem;
  right: 1rem;
  margin: 0 !important;
  padding: 0.35rem 0.8rem;
  font-family: var(--font-panel);
  font-size: 1rem !important;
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
  .mwm-submitted-row { grid-template-columns: minmax(0, 1fr); }
  .mwm-submitted-makey { order: -1; justify-self: center; width: min(14rem, 55vw) !important; }
  .mwm-submitted-text { padding-right: 0; }
  .mwm-submitted .mwm-issued-stamp { position: static; justify-self: start; margin: 0 !important; }
}

/* "SUBMIT A BUILD": the widest line is SUBMIT (about 5.6em). */
.sub-title {
  font-size: min(7rem, 14cqi);
}

.mwm-entries {
  display: grid;
  gap: 1rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.mwm-entry {
  display: grid;
  gap: 0.5rem;
  min-width: 0;
  max-width: var(--field-w);
  padding: 1rem;
  background: var(--color-white);
  border: 2px solid var(--pn-ink);
  overflow-wrap: anywhere;
}

.mwm-entry p { margin: 0; }

.entry-title { font-weight: 700; }
.entry-meta { color: var(--pn-label); }
.entry-chip {
  justify-self: start;
  padding: 0.2rem 0.5rem;
  color: var(--pn-ink);
  border: 1px solid currentColor;
  font-size: 0.875rem;
  font-weight: 600;
}

.entry-chip.is-accepted {
  color: var(--on-blue);
  background: var(--field-blue);
  border-color: var(--field-blue);
}

.entry-heading {
  container-type: inline-size;
  margin: 1.5rem 0 0;
}

.entry-heading .display-2 { font-size: min(var(--pn-d3), 8.5cqi); }

.bom {
  max-width: 14rem;
}

.proof {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 2rem;
}

.proof-opt {
  color: var(--pn-label);
  font-weight: 400;
}

.proof-file {
  max-width: 100%;
  font-family: var(--font-readout);
  font-size: 1rem;
}

.proof-file::file-selector-button {
  margin-right: 1rem;
  min-height: 2.75rem;
  padding: 0.6rem 1rem;
  font: 700 0.875rem/1 var(--font-readout);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--pn-ink);
  background: var(--color-white);
  border: 2px solid var(--pn-ink);
  cursor: pointer;
}

.proof-file:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.proof-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 0.75rem;
  max-width: var(--field-w);
  margin-top: 0.25rem;
}

.proof-name {
  flex-basis: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 1rem;
  font-weight: 600;
}

.proof-bar {
  flex: 1 1 10rem;
  height: 0.9rem;
  appearance: none;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
}

.proof-bar::-webkit-progress-bar {
  background: var(--color-white);
}

.proof-bar::-webkit-progress-value {
  background: var(--field-blue);
}

.proof-bar::-moz-progress-bar {
  background: var(--field-blue);
}

.proof-pct {
  min-width: 3.5rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.proof-done {
  padding: 0.3rem 0.6rem;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--on-blue);
  background: var(--field-blue);
}

.proof-msg {
  max-width: var(--field-w);
  margin: 0;
  font-size: 1rem;
  line-height: 1.45;
  color: var(--pn-label);
}
</style>
