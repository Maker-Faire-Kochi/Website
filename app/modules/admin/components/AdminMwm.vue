<script setup lang="ts">
import { DOC_CHECKLIST, WEEKS } from '~~/shared/mwm/schedule'
import { BUILDATHON, BUILD_TYPE_LABELS, type EntryChecklist, type EntryStatus, type FindingRow, type MwmAdminData, type RejectReason } from '~~/shared/mwm/types'
import { isHttpsUrl, MAX_LEN } from '~~/shared/mwm/validate'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import { AdminFetchError, leaveIfLocked } from '../composables/useInterestAnalytics'
import {
  decideMwmEntry, downloadMwmCsv, fetchMwmData, fetchMwmVideo, supersedeMwmFinding,
  type MwmAdminEntry, type MwmExportKind, type ReviewDecision,
} from '../composables/useMwmAdmin'

const PAGE = '/admin/makewithmakey'
const statuses = {
  pending_review: 'Pending review', accepted: 'Accepted', requires_action: 'Requires action', rejected: 'Rejected',
} satisfies Record<EntryStatus, string>
const decisions: ReviewDecision[] = ['accepted', 'requires_action', 'rejected']
const reasons = { copied: 'Copied', spam: 'Spam', incomplete: 'Incomplete', other: 'Other' } satisfies Record<RejectReason, string>
const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const when = (date: string) => time.format(new Date(date))
const buildathonLabels = new Map(BUILDATHON.map(({ value, label }) => [value, label]))
const checklistLabels = new Map(DOC_CHECKLIST.map(({ id, section }) => [id, section]))

const auth = useAdminAuth()
const { email, signOut } = auth
const data = shallowRef<MwmAdminData | null>(null)
const loading = ref(false)
const loadError = ref('')
const actionError = ref('')
const actionStatus = ref('')
const exports = ref<MwmExportKind | ''>('')
const filterWeek = ref('')
const filterStatus = ref<EntryStatus | ''>('pending_review')

const participants = computed(() => new Map(data.value?.participants.map(row => [row.id, row])))
const entryIndex = computed(() => new Map(data.value?.entries.map(row => [row.id, row])))
const totals = computed(() => {
  const byStatus: Record<EntryStatus, number> = { pending_review: 0, accepted: 0, requires_action: 0, rejected: 0 }
  const byWeek = new Map(WEEKS.map(({ id }) => [id, 0]))
  for (const entry of data.value?.entries ?? []) {
    byStatus[entry.status]++
    byWeek.set(entry.week, (byWeek.get(entry.week) ?? 0) + 1)
  }
  return { byStatus, byWeek }
})
const queue = computed(() => data.value?.entries.filter(entry =>
  (!filterWeek.value || String(entry.week) === filterWeek.value) && (!filterStatus.value || entry.status === filterStatus.value),
) ?? [])

const drawer = ref<HTMLDialogElement | null>(null)
const selectedId = ref<string | null>(null)
const selected = computed(() => selectedId.value ? entryIndex.value.get(selectedId.value) : undefined)
const checklist = computed(() => selected.value ? JSON.parse(selected.value.checklist) as EntryChecklist : [])
const repoCheckLabel = computed(() => {
  const value = selected.value?.repo_checks
  if (value === '"verified"') return 'Repo public · README found'
  if (value === '"overridden"') return 'Repo check overridden'
  if (value === '"skipped"') return 'Repo check skipped in development'
  return ''
})
const decision = ref<ReviewDecision | ''>('')
const reason = ref<RejectReason | ''>('')
const note = ref('')
const saving = ref(false)
const conflicted = ref(false)
const reviewError = ref('')
const reviewStatus = ref('')
const repoUnavailable = ref(false)
const overrideRepo = ref(false)
const findingBusy = ref('')
const proofUrl = ref('')
const proofError = ref('')
const proofBusy = ref(false)
let proofRequest = 0

const request = useAdminPage(auth, PAGE, () => {
  drawer.value?.close()
  closeEntry()
  resetDecision()
  data.value = null
  loading.value = false
  saving.value = false
  findingBusy.value = ''
  exports.value = ''
  loadError.value = ''
  actionError.value = ''
  actionStatus.value = ''
  reviewStatus.value = ''
}, load)

const entryLinks = computed(() => [
  { label: 'Repository', url: selected.value?.repo_url },
  { label: 'Demo', url: selected.value?.demo_url },
  { label: 'Video link', url: selected.value?.video_url },
].filter(({ url }) => url && isHttpsUrl(url)))

function clearProof() {
  proofRequest++
  proofUrl.value = ''
  proofError.value = ''
  proofBusy.value = false
}

function resetDecision() {
  decision.value = ''
  reason.value = ''
  note.value = ''
  conflicted.value = false
  reviewError.value = ''
  repoUnavailable.value = false
  overrideRepo.value = false
}

async function openEntry(entry: MwmAdminEntry) {
  const signal = request()
  if (!signal || !drawer.value) return
  selectedId.value = entry.id
  resetDecision()
  reviewStatus.value = ''
  clearProof()
  await nextTick()
  if (!signal.aborted) drawer.value?.showModal()
}

function closeEntry() {
  selectedId.value = null
  clearProof()
}

async function errorText(signal: AbortSignal, error: unknown, fallback: string) {
  if (await leaveIfLocked(error, PAGE)) {
    if (!signal.aborted) data.value = null
    return ''
  }
  return error instanceof AdminFetchError && error.status ? error.message : fallback
}

async function load() {
  const signal = request()
  if (!signal || loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const previousRevision = selected.value?.revision
    const rows = await fetchMwmData()
    if (signal.aborted) return
    data.value = rows
    if (selectedId.value && !selected.value) {
      drawer.value?.close()
      actionStatus.value = 'This entry is no longer available.'
    } else if (conflicted.value || previousRevision !== selected.value?.revision) {
      resetDecision()
      clearProof()
    }
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not load sprint data. Refresh and try again.')
    if (!signal.aborted) loadError.value = message
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function saveDecision() {
  const signal = request()
  const entry = selected.value
  if (!signal || !entry || !decision.value || saving.value || findingBusy.value || conflicted.value || loading.value) return
  const rejectReason = decision.value === 'rejected' ? reason.value : undefined
  if (rejectReason === '') return

  saving.value = true
  reviewStatus.value = ''
  reviewError.value = ''
  try {
    await decideMwmEntry({
      id: entry.id, revision: entry.revision, decision: decision.value, reason: rejectReason, note: note.value,
      override_repo_check: decision.value === 'accepted' && repoUnavailable.value && overrideRepo.value,
    })
    if (signal.aborted) return
    conflicted.value = true
    reviewStatus.value = 'Decision saved.'
    await load()
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not save the decision. Try again.')
    if (!signal.aborted) {
      conflicted.value = error instanceof AdminFetchError && error.status === 409 && message === 'The entry changed. Refresh and try again.'
      repoUnavailable.value = error instanceof AdminFetchError && error.status === 503 && message === 'GitHub repository check unavailable'
      overrideRepo.value = false
      reviewError.value = message
    }
  } finally {
    if (!signal.aborted) saving.value = false
  }
}

async function showProof(entry: MwmAdminEntry) {
  const signal = request()
  if (!signal) return
  const proof = ++proofRequest
  proofBusy.value = true
  proofError.value = ''
  proofUrl.value = ''
  try {
    const url = await fetchMwmVideo(entry.id)
    if (proof === proofRequest && !signal.aborted) proofUrl.value = url
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not load the proof video. Try again.')
    if (proof === proofRequest && !signal.aborted) proofError.value = message
  } finally {
    if (proof === proofRequest && !signal.aborted) proofBusy.value = false
  }
}

async function supersede(finding: FindingRow) {
  const signal = request()
  if (!signal || findingBusy.value || loading.value) return
  findingBusy.value = finding.id
  actionError.value = ''
  actionStatus.value = ''
  try {
    await supersedeMwmFinding(finding.id)
    if (signal.aborted) return
    actionStatus.value = 'Finding superseded.'
    await load()
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not supersede the finding. Try again.')
    if (signal.aborted) return
    actionError.value = message
    if (error instanceof AdminFetchError && error.status === 409) await load()
  } finally {
    if (!signal.aborted) findingBusy.value = ''
  }
}

async function exportCsv(kind: MwmExportKind) {
  const signal = request()
  if (!signal || exports.value) return
  exports.value = kind
  actionError.value = ''
  try {
    await downloadMwmCsv(kind, signal)
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not download the CSV. Try again.')
    if (!signal.aborted) actionError.value = message
  } finally {
    if (!signal.aborted) exports.value = ''
  }
}
</script>

<template>
  <div class="dashboard">
    <header class="dash-head">
      <div class="heading">
        <h1 class="display">Make with Makey</h1>
        <p class="signed-in"><span class="live-dot" aria-hidden="true" />{{ email }}</p>
      </div>
      <div class="actions">
        <button type="button" class="key" :disabled="loading" @click="load">Refresh</button>
        <button type="button" class="key" @click="signOut">Sign out</button>
      </div>
    </header>

    <p v-if="loading" class="state" role="status"><span class="state-bar" aria-hidden="true" />Loading sprint data…</p>
    <p v-if="loadError" class="error" role="alert">{{ loadError }}</p>
    <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
    <p v-if="actionStatus" role="status">{{ actionStatus }}</p>
    <template v-if="data">
      <p v-if="data.legacyCounts.registrations || data.legacyCounts.submissions" role="status">
        Legacy tables contain {{ data.legacyCounts.registrations }} registrations and {{ data.legacyCounts.submissions }} submissions.
      </p>
      <dl class="kpis" aria-label="Sprint totals">
        <div class="kpi-primary"><dt>Participants</dt><dd>{{ data.participants.length }}</dd></div>
        <div v-for="(label, status) in statuses" :key="status"><dt>{{ label }}</dt><dd>{{ totals.byStatus[status] }}</dd></div>
        <div v-for="week in WEEKS" :key="week.id"><dt>Week {{ week.id }} entries</dt><dd>{{ totals.byWeek.get(week.id) }}</dd></div>
      </dl>

      <section class="admin-section" aria-labelledby="mwm-queue">
        <header class="section-head">
          <div class="heading"><h2 id="mwm-queue" class="display-2">Review queue</h2></div>
          <button class="key key-red" type="button" :disabled="!!exports" @click="exportCsv('entries')">Download entries CSV</button>
        </header>
        <div class="actions filters">
          <label>Week
            <select v-model="filterWeek">
              <option value="">All weeks</option>
              <option v-for="week in WEEKS" :key="week.id" :value="String(week.id)">Week {{ week.id }} · {{ week.title }}</option>
            </select>
          </label>
          <label>Status
            <select v-model="filterStatus">
              <option value="">All statuses</option>
              <option v-for="(label, status) in statuses" :key="status" :value="status">{{ label }}</option>
            </select>
          </label>
        </div>
        <p role="status">{{ queue.length }} of {{ data.entries.length }} entries</p>
        <div v-if="queue.length" class="table-wrap">
          <table aria-label="Entries matching review filters">
            <thead><tr><th scope="col">Build</th><th scope="col">Week</th><th scope="col">Team</th><th scope="col">Status</th><th scope="col">Submitted (IST)</th></tr></thead>
            <tbody>
              <tr v-for="entry in queue" :key="entry.id">
                <th scope="row"><button type="button" class="text-action" aria-haspopup="dialog" @click="openEntry(entry)">{{ entry.project_title }}</button></th>
                <td>{{ entry.week }}</td><td>{{ entry.team_name }}</td><td>{{ statuses[entry.status] }}</td><td>{{ when(entry.submitted_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else>No entries match these filters.</p>
      </section>

      <section class="admin-section" aria-labelledby="mwm-findings">
        <div class="heading"><h2 id="mwm-findings" class="display-2">Findings</h2></div>
        <ul v-if="data.findings.length" class="findings">
          <li v-for="finding in data.findings" :key="finding.id">
            <div>
              <strong>{{ participants.get(finding.participant_id)?.name ?? finding.participant_id }} · {{ reasons[finding.reason] }}</strong>
              <p>{{ when(finding.created_at) }} IST · {{ finding.created_by }}</p>
              <button v-if="entryIndex.has(finding.entry_id)" type="button" class="text-action" aria-haspopup="dialog" @click="openEntry(entryIndex.get(finding.entry_id)!)">
                {{ entryIndex.get(finding.entry_id)?.project_title }}
              </button>
              <p v-if="finding.superseded_at">Superseded {{ when(finding.superseded_at) }} IST by {{ finding.superseded_by }}</p>
            </div>
            <button v-if="!finding.superseded_at" type="button" class="key key-red" :disabled="!!findingBusy || loading" @click="supersede(finding)">
              {{ findingBusy === finding.id ? 'Superseding…' : 'Supersede' }}
            </button>
          </li>
        </ul>
        <p v-else>No findings recorded.</p>
      </section>

      <section class="admin-section" aria-labelledby="mwm-participants">
        <header class="section-head">
          <div class="heading"><h2 id="mwm-participants" class="display-2">Participants</h2></div>
          <button class="key key-red" type="button" :disabled="!!exports" @click="exportCsv('participants')">Download participants CSV</button>
        </header>
        <div v-if="data.participants.length" class="table-wrap">
          <table aria-label="Registered participants">
            <thead><tr><th scope="col">Name</th><th scope="col">Passport</th><th scope="col">Email</th><th scope="col">WhatsApp</th>
              <th scope="col">Designation</th><th scope="col">Organisation</th><th scope="col">District</th><th scope="col">Build day</th><th scope="col">Status</th></tr></thead>
            <tbody>
              <tr v-for="person in data.participants" :key="person.id">
                <th scope="row">{{ person.name }}</th><td>@{{ person.handle }}<br>{{ person.passport_number }}</td>
                <td><a :href="`mailto:${person.email}`">{{ person.email }}</a></td><td>{{ person.phone ?? '—' }}</td>
                <td>{{ person.designation === 'other' ? person.designation_other ?? 'Not set' : person.designation }}</td>
                <td>{{ person.organisation ?? '—' }}</td><td>{{ person.district }}</td>
                <td>{{ buildathonLabels.get(person.buildathon) }}</td>
                <td>
                  <strong v-if="person.under18" class="error">Under 18 · {{ person.guardian_consent ? 'Guardian consent recorded' : 'Guardian consent missing' }}</strong>
                  <p v-if="person.disqualified" class="error">Disqualified</p>
                  <span v-else-if="!person.under18">Active</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else>No participants registered.</p>
      </section>
    </template>

    <dialog ref="drawer" class="drawer" aria-labelledby="entry-title" @close="closeEntry" @cancel="saving && $event.preventDefault()">
      <div v-if="selected" class="drawer-body">
        <header class="section-head">
          <div class="heading">
            <p class="label">Week {{ selected.week }} · {{ statuses[selected.status] }}</p>
            <h2 id="entry-title" class="display-2">{{ selected.project_title }}</h2>
          </div>
          <button type="button" class="key" autofocus :disabled="saving" @click="drawer?.close()">Close</button>
        </header>
        <p><strong>{{ selected.team_name }}</strong> · Revision {{ selected.revision }}
          · {{ selected.week === 0 ? 'Warm-up' : selected.on_time ? 'On time' : 'Outside the on-time window' }}</p>
        <p class="entry-text">{{ selected.summary }}</p>
        <p>Build type · {{ selected.build_type ? BUILD_TYPE_LABELS[selected.build_type] : 'Not set' }}</p>
        <p v-if="repoCheckLabel">{{ repoCheckLabel }}</p>
        <p>Bill of materials ₹{{ selected.bom_cost_inr.toLocaleString('en-IN') }}</p>
        <p v-if="selected.ai_used" class="entry-text"><strong>AI disclosure</strong> {{ selected.ai_disclosure }}</p>
        <div class="actions">
          <a v-for="link in entryLinks" :key="link.label" :href="link.url!" class="key" target="_blank" rel="noopener noreferrer">{{ link.label }}</a>
          <button v-if="selected.proof_video_key" type="button" class="key" :disabled="proofBusy" @click="showProof(selected)">
            {{ proofBusy ? 'Loading proof…' : proofUrl ? 'Refresh proof link' : 'Load proof video' }}
          </button>
        </div>
        <p v-if="proofError" class="error" role="alert">{{ proofError }}</p>
        <div v-if="proofUrl">
          <video :src="proofUrl" controls preload="metadata" aria-label="Uploaded proof video"
            @error="proofError = 'Could not play the proof video. Try the link or refresh it.'" />
          <a :href="proofUrl" target="_blank" rel="noopener noreferrer">Open uploaded proof in a new tab</a>
        </div>

        <section class="drawer-section">
          <h3>Documentation checklist</h3>
          <ul v-if="checklist.length">
            <li v-for="item in checklist" :key="typeof item === 'string' ? item : item.id">
              {{ checklistLabels.get(typeof item === 'string' ? item : item.id) }}
              <template v-if="typeof item !== 'string'">
                · {{ item.state === 'included' ? 'Included' : `Not applicable · ${item.reason}` }}
              </template>
            </li>
          </ul>
          <p v-else>No items confirmed.</p>
        </section>

        <section class="drawer-section">
          <h3>Roster</h3>
          <ul>
            <li v-for="member in selected.roster" :key="member.participant_id">
              {{ participants.get(member.participant_id)?.name ?? member.participant_id }}
              · {{ member.role === 'lead' ? 'Lead' : 'Member' }} · {{ member.state }}
            </li>
          </ul>
        </section>

        <section class="drawer-section">
          <h3>Latest review</h3>
          <template v-if="selected.reviewed_at">
            <p>{{ statuses[selected.status] }}<template v-if="selected.reject_reason"> · {{ reasons[selected.reject_reason] }}</template>
              · {{ when(selected.reviewed_at) }} IST · {{ selected.reviewed_by }}</p>
            <p v-if="selected.reviewer_note" class="entry-text">{{ selected.reviewer_note }}</p>
          </template>
          <p v-else>No current review recorded.</p>
        </section>

        <form class="drawer-section decision" @submit.prevent="saveDecision">
          <h3>Decide</h3>
          <p v-if="reviewStatus" role="status">{{ reviewStatus }}</p>
          <p v-if="reviewError || loadError" class="error" role="alert">{{ reviewError || loadError }}</p>
          <button v-if="conflicted" type="button" class="key key-red" :disabled="loading || saving" @click="load">
            {{ loading ? 'Refreshing…' : 'Refresh' }}
          </button>
          <fieldset :disabled="saving || !!findingBusy || conflicted || loading">
            <label>Decision
              <select v-model="decision" required>
                <option value="" disabled>Select a decision</option>
                <option v-for="value in decisions" :key="value" :value="value">{{ statuses[value] }}</option>
              </select>
            </label>
            <label v-if="decision === 'rejected'">Reason
              <select v-model="reason" required>
                <option value="" disabled>Select a reason</option>
                <option v-for="(label, value) in reasons" :key="value" :value="value">{{ label }}</option>
              </select>
            </label>
            <label>Note (optional)
              <textarea v-model="note" :maxlength="MAX_LEN.long" rows="4" />
            </label>
            <label v-if="decision === 'accepted' && repoUnavailable">
              <input v-model="overrideRepo" type="checkbox" /> Accept with GitHub check overridden
            </label>
            <button type="submit" class="key key-red" :disabled="!decision || (decision === 'rejected' && !reason)">
              {{ saving ? 'Saving…' : 'Save decision' }}
            </button>
          </fieldset>
        </form>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.dashboard { max-width: 90rem; margin-inline: auto; font-family: var(--font-readout); overflow-wrap: anywhere; }
.dash-head, .section-head, .actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; }
.dash-head, .admin-section { padding-block: 1.5rem; }
.dash-head, .admin-section, .drawer-section { border-bottom: 0.125rem solid var(--pn-ink); }
.heading { flex: 1 1 18rem; min-width: 0; container-type: inline-size; }
.heading .display { font-size: min(var(--pn-d1), 10cqi); }
.heading .display-2 { font-size: min(var(--pn-d2), 10cqi); }
.signed-in { display: flex; align-items: center; gap: 0.5rem; color: var(--pn-label); font-size: 0.875rem; }
.live-dot { width: 0.5rem; height: 0.5rem; flex: none; border-radius: 50%; background: var(--color-cyan); animation: live 2s ease-in-out infinite; }
@keyframes live {
  from, to { box-shadow: 0 0 0 0.125rem color-mix(in srgb, var(--color-cyan) 30%, transparent); }
  50% { box-shadow: 0 0 0 0.375rem transparent; }
}
.state { position: relative; padding-top: 0.75rem; }
.state-bar {
  position: absolute; inset: 0 0 auto; height: 0.1875rem;
  background: linear-gradient(90deg, transparent, var(--color-cyan), transparent) 0 / 40% 100% no-repeat;
  animation: scan 1.1s linear infinite;
}
@keyframes scan { from { background-position: -40% 0; } to { background-position: 140% 0; } }
@media (prefers-reduced-motion: reduce) {
  .live-dot, .state-bar { animation: none; }
}
.error { color: var(--color-red-cta); }
.kpis {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  border: 0.0625rem solid var(--pn-ink); overflow: hidden;
}
.kpis div { padding: 0.75rem; box-shadow: -0.0625rem 0 var(--pn-ink), 0 -0.0625rem var(--pn-ink); }
.kpi-primary { background: var(--pn-ink); color: var(--pn-on-deep); }
.kpi-primary dt { color: var(--pn-label-deep); }
.kpis dt { font-size: 0.8125rem; }
.kpis dd { margin: 0.25rem 0 0; font: 400 1.75rem / var(--lh-display) var(--font-panel); }
.admin-section { display: grid; gap: 0.75rem; }
.admin-section p { margin: 0; }
.actions { justify-content: flex-start; }
.filters { align-items: end; }
label { display: grid; gap: 0.375rem; min-width: 0; max-width: 100%; font-weight: 600; }
select, textarea {
  width: 100%; min-height: 2.75rem; padding: 0.45rem 0.6rem; border: 0.0625rem solid var(--pn-ink);
  border-radius: 0; color: var(--pn-ink); background: var(--pn-enamel); font: inherit; font-weight: 400;
}
.table-wrap { overflow: auto; border: 0.0625rem solid var(--pn-ink); }
table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
th, td { padding: 0.65rem; border-bottom: 0.0625rem solid var(--color-hairline); text-align: left; vertical-align: top; }
thead { background: var(--color-surface); }
.text-action {
  border: 0; background: transparent; color: var(--field-blue); padding: 0.5rem 0; text-align: left;
  font: inherit; text-decoration: underline; text-underline-offset: 0.15em; cursor: pointer; overflow-wrap: anywhere;
}
.findings { padding: 0; margin: 0; list-style: none; }
.findings li { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; padding: 0.75rem 0; border-bottom: 0.0625rem solid var(--color-hairline); }
.drawer {
  position: fixed; inset: 0 0 0 auto; margin: 0; width: min(100%, 43rem); max-width: 100%; max-height: 100%;
  height: 100%; overflow: auto; overscroll-behavior: contain; border: 0; border-left: 0.125rem solid var(--pn-ink);
  padding: clamp(1rem, 3vw, 2rem); background: var(--pn-enamel); color: var(--pn-ink);
}
.drawer::backdrop { background: color-mix(in srgb, var(--color-ink) 65%, transparent); }
.drawer-body { padding-bottom: 1rem; }
.drawer :is(h2, h3) { margin-block: 0.25rem; }
.drawer-section { padding-block: 1rem; }
.drawer-section ul { padding-inline-start: 1.25rem; }
.drawer video { display: block; width: 100%; max-height: 45svh; margin-block: 0.75rem; background: var(--pn-ink); }
.entry-text { white-space: pre-wrap; }
.decision fieldset { display: grid; gap: 0.75rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.decision .key { justify-self: start; margin-top: 0.5rem; }
</style>
