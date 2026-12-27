<script setup lang="ts">
import { DOC_CHECKLIST, finalLabel, REVIEW_HOURS, sprintWindows } from '~~/shared/mwm/schedule'
import { BUILDATHON, BUILD_TYPE_LABELS, type EntryChecklist, type EntryStatus, type FindingRow, type MwmAdminData, type RejectReason } from '~~/shared/mwm/types'
import { isHttpsUrl, MAX_LEN } from '~~/shared/mwm/validate'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import { AdminFetchError, daySeries, labelMap, leaveIfLocked, tally } from '../composables/useInterestAnalytics'
import {
  decideMwmEntry, downloadMwmCsv, fetchMwmData, fetchMwmPhoto, fetchMwmVideo, removeMwmPhoto, supersedeMwmFinding,
  type MwmAdminEntry, type MwmExportKind, type ReviewDecision,
} from '../composables/useMwmAdmin'
import AdminBarChart from './AdminBarChart.vue'
import AdminConfirm from './AdminConfirm.vue'
import AdminCount from './AdminCount.vue'
import AdminDonut from './AdminDonut.vue'
import AdminLineChart from './AdminLineChart.vue'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'
import AdminLoadingRows from './AdminLoadingRows.vue'
import AdminOutcome from './AdminOutcome.vue'
import AdminStatusChip from './AdminStatusChip.vue'

const PAGE = '/admin/makewithmakey'
const statuses = {
  pending_review: 'Pending review', accepted: 'Accepted', requires_action: 'Needs changes', rejected: 'Rejected',
} satisfies Record<EntryStatus, string>
const statusTones = { pending_review: 'waiting', accepted: 'positive', requires_action: undefined, rejected: 'closed' } satisfies Record<EntryStatus, string | undefined>
const decisions = { accepted: 'Accept', requires_action: 'Request changes', rejected: 'Reject' } satisfies Record<ReviewDecision, string>
const reasons = { copied: 'Copied', spam: 'Spam', incomplete: 'Incomplete', other: 'Other' } satisfies Record<RejectReason, string>
const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const when = (date: string) => time.format(new Date(date))
const buildathonLabels = new Map(BUILDATHON.map(({ value, label }) => [value, label]))
const checklistLabels = new Map(DOC_CHECKLIST.map(({ id, section }) => [id, section]))

const auth = useAdminAuth()
const { email } = auth
const data = shallowRef<MwmAdminData | null>(null)
const loading = ref(false)
const loadError = ref('')
const initialLoad = computed(() => !data.value && !loadError.value)
const actionError = ref('')
const actionStatus = ref('')
const exports = ref<MwmExportKind | ''>('')
const filterWeek = ref('')
const filterStatus = ref<EntryStatus | ''>('pending_review')
const search = ref('')
const confirmation = ref<InstanceType<typeof AdminConfirm> | null>(null)
const { state: motion } = useMotion()

const nowMs = ref<number | null>(null)
let clockOffset = 0
let clockTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  clockTimer = setInterval(() => {
    if (nowMs.value !== null) nowMs.value = Date.now() + clockOffset
  }, 30_000)
})
onUnmounted(() => clearInterval(clockTimer))

const sprint = useMwmSprint()
const weeks = useMwmWeeks()
const windows = computed(() => nowMs.value === null ? null : sprintWindows(new Date(nowMs.value), sprint.value))
const isOverdue = (entry: MwmAdminEntry) => nowMs.value !== null && entry.status === 'pending_review'
  && entry.review_due_at !== null && Date.parse(entry.review_due_at) <= nowMs.value
const overdueCount = computed(() => data.value?.entries.filter(isOverdue).length ?? 0)

const participants = computed(() => new Map(data.value?.participants.map(row => [row.id, row])))
const entryIndex = computed(() => new Map(data.value?.entries.map(row => [row.id, row])))
const totals = computed(() => {
  const byStatus: Record<EntryStatus, number> = { pending_review: 0, accepted: 0, requires_action: 0, rejected: 0 }
  const byWeek = new Map(weeks.value.map(({ id }) => [id, 0]))
  for (const entry of data.value?.entries ?? []) {
    byStatus[entry.status]++
    byWeek.set(entry.week, (byWeek.get(entry.week) ?? 0) + 1)
  }
  return { byStatus, byWeek }
})
const analytics = computed(() => {
  const makers = data.value?.participants ?? []
  const builds = data.value?.entries.length ?? 0
  const cities = new Map(makers.map(maker => [maker.city.trim().toLowerCase(), maker.city.trim()]))
  const percent = (count: number) => Math.round((count / Math.max(1, builds)) * 1000) / 10
  return {
    daily: daySeries(makers, 30),
    cities: tally(makers, maker => maker.city.trim().toLowerCase(), city => cities.get(city) ?? city),
    districts: tally(makers, maker => maker.district, district => district),
    buildDays: tally(makers, maker => maker.buildathon, labelMap(BUILDATHON)),
    weeks: weeks.value.map(({ id, title }) => {
      const count = totals.value.byWeek.get(id) ?? 0
      return { value: String(id), label: `Week ${id} · ${title}`, count, pct: percent(count) }
    }),
    statuses: (Object.keys(statuses) as EntryStatus[]).map(status => {
      const count = totals.value.byStatus[status]
      return { value: status, label: statuses[status], count, pct: percent(count) }
    }),
  }
})
const queue = computed(() => {
  const query = search.value.trim().toLowerCase()
  const entries = data.value?.entries.filter(entry =>
    (!filterWeek.value || String(entry.week) === filterWeek.value)
    && (!filterStatus.value || entry.status === filterStatus.value)
    && (!query || [entry.project_title, entry.team_name].some(value => value.toLowerCase().includes(query))),
  ) ?? []
  return filterStatus.value === 'pending_review'
    ? entries.sort((a, b) => (a.review_due_at ?? a.submitted_at).localeCompare(b.review_due_at ?? b.submitted_at))
    : entries
})

function clearFilters() {
  search.value = ''
  filterWeek.value = ''
  filterStatus.value = ''
}

const drawer = ref<HTMLDialogElement | null>(null)
const drawerEntering = ref(false)
watch(motion, value => { if (value !== 'running') drawerEntering.value = false })
const queueHeading = ref<HTMLElement | null>(null)
const findingsHeading = ref<HTMLElement | null>(null)
const decisionSection = ref<HTMLFormElement | null>(null)
let entryTrigger: HTMLElement | null = null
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
const proofRefreshing = ref(false)
const entryRefreshing = computed(() => !!selectedId.value && conflicted.value && loading.value)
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
  search.value = ''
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
  proofRefreshing.value = false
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

async function openEntry(entry: MwmAdminEntry, event: MouseEvent) {
  const signal = request()
  if (!signal || !drawer.value) return
  entryTrigger = event.currentTarget as HTMLElement
  selectedId.value = entry.id
  resetDecision()
  reviewStatus.value = ''
  clearProof()
  await nextTick()
  if (!signal.aborted && drawer.value && !drawer.value.open) {
    drawerEntering.value = motion.value === 'running'
    drawer.value.showModal()
  }
}

function closeEntry() {
  selectedId.value = null
  clearProof()
}

function handleDrawerClose() {
  drawerEntering.value = false
  closeEntry()
  if (request()) {
    if (reviewStatus.value) actionStatus.value = reviewStatus.value
    const target = entryTrigger?.isConnected ? entryTrigger : queueHeading.value
    target?.focus()
  }
  entryTrigger = null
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
    const rows = await fetchMwmData(signal)
    if (signal.aborted) return
    data.value = rows
    nowMs.value = Date.parse(rows.asOf)
    clockOffset = nowMs.value - Date.now()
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
  const choice = decision.value
  if (!signal || !entry || !choice || saving.value || findingBusy.value || conflicted.value || loading.value) return
  const rejectReason = choice === 'rejected' ? reason.value : undefined
  if (rejectReason === '') return
  if (rejectReason) {
    const finding = rejectReason === 'copied' || rejectReason === 'spam'
      ? ' This also records a finding for each confirmed team member.' : ''
    const confirmed = await confirmation.value?.ask('Reject build',
      `Reject “${entry.project_title}” for ${reasons[rejectReason].toLowerCase()}?${finding}`)
    if (!confirmed || signal.aborted || selected.value?.id !== entry.id || selected.value.revision !== entry.revision) return
  }

  saving.value = true
  reviewStatus.value = ''
  reviewError.value = ''
  try {
    await decideMwmEntry({
      id: entry.id, revision: entry.revision, decision: choice, reason: rejectReason, note: note.value,
      override_repo_check: choice === 'accepted' && repoUnavailable.value && overrideRepo.value,
    })
    if (signal.aborted) return
    conflicted.value = true
    reviewStatus.value = `Saved “${entry.project_title}” as ${statuses[choice].toLowerCase()}.`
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
  if (!signal || proofBusy.value) return
  const proof = ++proofRequest
  proofRefreshing.value = !!proofUrl.value
  proofBusy.value = true
  proofError.value = ''
  proofUrl.value = ''
  try {
    const url = await fetchMwmVideo(entry.id, signal)
    if (proof === proofRequest && !signal.aborted) proofUrl.value = url
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not load the proof video. Try again.')
    if (proof === proofRequest && !signal.aborted) proofError.value = message
  } finally {
    if (proof === proofRequest && !signal.aborted) {
      proofBusy.value = false
      proofRefreshing.value = false
    }
  }
}

async function supersede(finding: FindingRow, event: MouseEvent) {
  const signal = request()
  if (!signal || findingBusy.value || loading.value) return
  const trigger = event.currentTarget as HTMLButtonElement
  const row = trigger.closest('li')
  const maker = participants.value.get(finding.participant_id)?.name ?? finding.participant_id
  const confirmed = await confirmation.value?.ask('Supersede finding',
    `Supersede this ${reasons[finding.reason].toLowerCase()} finding for ${maker}? It will stop counting toward disqualification.`)
  if (!confirmed || signal.aborted) return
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
    if (!signal.aborted) {
      findingBusy.value = ''
      await nextTick()
      if (!signal.aborted && document.activeElement === document.body) {
        const target = trigger.isConnected ? trigger : row?.querySelector('button') ?? findingsHeading.value
        target?.focus()
      }
    }
  }
}

// Passport photos: private to the participant and organizers, shown in a modal on request.
const photoDialog = ref<HTMLDialogElement | null>(null)
const photo = ref<{ id: string, name: string, url: string } | null>(null)
const photoBusy = ref('')
let photoTrigger: HTMLElement | null = null

async function viewPhoto(person: MwmAdminData['participants'][number], event: MouseEvent) {
  const signal = request()
  if (!signal || photoBusy.value) return
  photoTrigger = event.currentTarget as HTMLElement
  photoBusy.value = person.id
  actionError.value = ''
  try {
    const url = await fetchMwmPhoto(person.id, signal)
    if (signal.aborted) return
    photo.value = { id: person.id, name: person.name, url }
    await nextTick()
    photoDialog.value?.showModal()
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not load the photo. Try again.')
    if (!signal.aborted) actionError.value = message
  } finally {
    if (!signal.aborted) photoBusy.value = ''
  }
}

function closePhoto() {
  photo.value = null
  if (photoTrigger?.isConnected) photoTrigger.focus()
  photoTrigger = null
}

async function removePhoto(person: { id: string, name: string }) {
  const signal = request()
  if (!signal || photoBusy.value) return
  const confirmed = await confirmation.value?.ask('Remove photo',
    `Remove ${person.name}’s passport photo? It is deleted from storage and they can upload a new one.`)
  if (!confirmed || signal.aborted) return
  photoBusy.value = person.id
  actionError.value = ''
  actionStatus.value = ''
  try {
    await removeMwmPhoto(person.id)
    if (signal.aborted) return
    photoDialog.value?.close()
    actionStatus.value = `Removed ${person.name}’s passport photo.`
    await load()
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not remove the photo. Try again.')
    if (!signal.aborted) actionError.value = message
  } finally {
    if (!signal.aborted) photoBusy.value = ''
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
  <div class="admin-page">
    <header class="admin-mast">
      <div>
        <h1 class="display">Make with Makey</h1>
        <div v-if="data || initialLoad" class="admin-load-stack admin-mast-counts" :aria-busy="initialLoad">
          <span :inert="initialLoad"><strong><AdminCount v-if="data" :value="data.participants.length" motion-key="header-registrations" /></strong> registrations
            · <strong><AdminCount v-if="data" :value="data.entries.length" motion-key="header-submissions" /></strong> submissions
            · <strong><AdminCount v-if="data" :value="totals.byStatus.pending_review" motion-key="header-pending" /></strong> pending review</span>
          <AdminLoadingOverlay :loading="initialLoad">
            <span class="admin-count-placeholder"><LoadingSkeleton :width="6" /><LoadingSkeleton :width="6" /><LoadingSkeleton :width="7" /></span>
          </AdminLoadingOverlay>
        </div>
        <p v-if="email || initialLoad" class="admin-count">
          <LoadingSkeleton v-if="initialLoad" :width="11" :height="1.3125" />
          <template v-else>Signed in as {{ email }}</template>
        </p>
        <p v-if="windows" class="admin-count">
          Registration {{ windows.registration }} · Submissions {{ windows.submissions }}
          <template v-if="windows.submissions === 'upcoming'"> · Opens {{ weeks[0]!.opensLabel }}</template>
          <template v-else-if="windows.submissions === 'open'"> · Closes {{ finalLabel(sprint) }}</template>
        </p>
      </div>
      <div class="admin-actions">
        <a v-if="data || initialLoad" class="key" href="#mwm-queue">Review queue</a>
        <button type="button" class="key request-key" :disabled="initialLoad || loading" :aria-busy="loading" @click="load">Refresh</button>
      </div>
    </header>

    <p class="visually-hidden" role="status">{{ initialLoad ? 'Loading sprint data…' : loading ? 'Refreshing sprint data…' : '' }}</p>
    <div v-if="loadError" class="admin-state" data-tone="attention">
      <p role="alert">{{ loadError }}</p>
      <button type="button" class="key key-red" :disabled="loading" @click="load">Retry loading sprint data</button>
    </div>
    <AdminOutcome :message="actionError" error />
    <AdminOutcome :message="actionStatus" />
    <template v-if="data || initialLoad">
      <p v-if="data && (data.legacyCounts.registrations || data.legacyCounts.submissions)" role="status">
        Legacy tables contain {{ data.legacyCounts.registrations }} registrations and {{ data.legacyCounts.submissions }} submissions.
      </p>
      <section class="admin-section" :aria-busy="initialLoad" aria-labelledby="mwm-analytics">
        <h2 id="mwm-analytics">Sprint analytics</h2>
        <AdminLineChart :loading="initialLoad" fig="01" title="Registrations per day · last 30 days" :days="analytics.daily" unit="registrations" />
        <div class="analytics-grid">
          <AdminBarChart :loading="initialLoad" fig="02" title="Registrations by city" :rows="analytics.cities" :limit="analytics.cities.length" scroll />
          <AdminBarChart :loading="initialLoad" fig="03" title="Registrations by district" :rows="analytics.districts" :limit="analytics.districts.length" scroll />
          <AdminBarChart :loading="initialLoad" fig="04" title="Build-day choices at registration" :rows="analytics.buildDays" />
          <AdminBarChart :loading="initialLoad" fig="05" title="Submissions by challenge week" :rows="analytics.weeks" tone="blue" />
          <AdminDonut :loading="initialLoad" fig="06" title="Submissions by review status" :rows="analytics.statuses" />
        </div>
      </section>
      <section class="admin-section" :aria-busy="initialLoad" aria-labelledby="mwm-queue">
        <header class="section-head">
          <h2 id="mwm-queue" ref="queueHeading" tabindex="-1">Review queue</h2>
          <button class="key request-key" type="button" :disabled="initialLoad || !!exports" :aria-busy="exports === 'entries'" @click="exportCsv('entries')">
            Download entries CSV
          </button>
        </header>
        <dl class="kpis" aria-label="Review totals">
          <div v-for="(label, status) in statuses" :key="status" :class="{ 'kpi-primary': status === 'pending_review' }">
            <dt>{{ label }}</dt><dd>
              <LoadingSkeleton v-if="initialLoad" class="kpi-placeholder" :width="2.25" />
              <AdminCount v-else :value="totals.byStatus[status]" :motion-key="status" />
            </dd>
          </div>
        </dl>
        <p v-if="data" class="admin-count">
          {{ REVIEW_HOURS }}-hour review target. Pending builds are ordered by due time.
          <strong v-if="overdueCount">{{ overdueCount }} overdue</strong>
        </p>
        <div class="admin-filters" role="group" aria-label="Filter builds">
          <label class="admin-field">Search
            <input v-model="search" class="admin-input" type="search" placeholder="Project or team name" />
          </label>
          <label class="admin-field">Week
            <select v-model="filterWeek" class="admin-input">
              <option value="">All weeks</option>
              <option v-for="week in weeks" :key="week.id" :value="String(week.id)">
                Week {{ week.id }} · {{ week.title }} {{ initialLoad ? '' : `(${totals.byWeek.get(week.id)})` }}
              </option>
            </select>
          </label>
          <label class="admin-field">Status
            <select v-model="filterStatus" class="admin-input">
              <option value="">All statuses</option>
              <option v-for="(label, status) in statuses" :key="status" :value="status">{{ label }}</option>
            </select>
          </label>
        </div>
        <LoadingSkeleton v-if="initialLoad" :width="6" />
        <p v-else class="admin-count" role="status">{{ queue.length }} of {{ data?.entries.length }} builds</p>
        <p v-if="initialLoad || queue.length" class="admin-count admin-table-hint">Scroll the table to see all columns.</p>
        <div v-if="initialLoad || queue.length" class="admin-table-wrap" :aria-busy="initialLoad" role="region" aria-label="Build review table" :tabindex="initialLoad ? undefined : 0">
          <table class="admin-table queue-table">
            <thead><tr><th scope="col">Build</th><th scope="col">Status</th><th scope="col">Week</th><th scope="col">Team</th><th scope="col">Submitted (IST)</th></tr></thead>
            <Transition name="admin-table-load">
              <AdminLoadingRows v-if="initialLoad" class="queue-placeholder" :columns="5" />
            </Transition>
            <AdminMotion v-if="!initialLoad" as="tbody" motion-key="build-review-rows">
              <tr v-for="entry in queue" :key="entry.id">
                <th scope="row">
                  <span class="build-title">{{ entry.project_title }}</span>
                  <button type="button" class="key" :class="{ 'key-red': entry.status === 'pending_review' }"
                    :aria-label="`${entry.status === 'pending_review' ? 'Review' : 'View review for'} ${entry.project_title}`"
                    aria-haspopup="dialog" @click="openEntry(entry, $event)">
                    {{ entry.status === 'pending_review' ? 'Review' : 'View review' }}
                  </button>
                </th>
                <td><AdminStatusChip :label="statuses[entry.status]" :tone="statusTones[entry.status]" /></td>
                <td>{{ entry.week }}</td><td>{{ entry.team_name }}</td>
                <td>
                  <time :datetime="entry.submitted_at">{{ when(entry.submitted_at) }}</time>
                  <div v-if="entry.review_due_at">
                    <strong v-if="isOverdue(entry)">Overdue · </strong>
                    Due <time :datetime="entry.review_due_at">{{ when(entry.review_due_at) }}</time>
                  </div>
                </td>
              </tr>
            </AdminMotion>
          </table>
        </div>
        <div v-else class="admin-state admin-table-empty">
          <p v-if="!data?.entries.length">No builds have been submitted yet.</p>
          <p v-else-if="filterStatus === 'pending_review' && !filterWeek && !search.trim()">No builds are waiting for review.</p>
          <p v-else>No builds match your search and filters.</p>
          <button v-if="data?.entries.length" class="key" type="button" @click="clearFilters">Show all builds</button>
        </div>
      </section>

      <section class="admin-section" :aria-busy="initialLoad" aria-labelledby="mwm-findings">
        <h2 id="mwm-findings" ref="findingsHeading" tabindex="-1">Findings <span v-if="data" class="admin-count">({{ data.findings.length }})</span></h2>
        <div v-if="initialLoad" class="admin-state"><LoadingSkeleton :width="12" /></div>
        <ul v-else-if="data?.findings.length" class="findings">
          <li v-for="finding in data.findings" :key="finding.id">
            <div>
              <strong>{{ participants.get(finding.participant_id)?.name ?? finding.participant_id }} · {{ reasons[finding.reason] }}</strong>
              <p>{{ when(finding.created_at) }} IST · {{ finding.created_by }}</p>
              <button v-if="entryIndex.has(finding.entry_id)" type="button" class="admin-text-link text-action" aria-haspopup="dialog" @click="openEntry(entryIndex.get(finding.entry_id)!, $event)">
                {{ entryIndex.get(finding.entry_id)?.project_title }}
              </button>
              <p v-if="finding.superseded_at">Superseded {{ when(finding.superseded_at) }} IST by {{ finding.superseded_by }}</p>
            </div>
            <button v-if="!finding.superseded_at" type="button" class="key key-red request-key" aria-haspopup="dialog"
              :disabled="!!findingBusy || loading" :aria-busy="findingBusy === finding.id" @click="supersede(finding, $event)">
              Supersede
            </button>
          </li>
        </ul>
        <p v-else class="admin-state">No findings recorded.</p>
      </section>

      <section class="admin-section" :aria-busy="initialLoad" aria-labelledby="mwm-participants">
        <header class="section-head">
          <h2 id="mwm-participants">Participants <span v-if="data" class="admin-count">({{ data.participants.length }})</span></h2>
          <button class="key request-key" type="button" :disabled="initialLoad || !!exports" :aria-busy="exports === 'participants'" @click="exportCsv('participants')">
            Download participants CSV
          </button>
        </header>
        <p v-if="initialLoad || data?.participants.length" class="admin-count admin-table-hint participant-hint">Scroll the table to see all columns.</p>
        <div v-if="initialLoad || data?.participants.length" class="admin-table-wrap" :aria-busy="initialLoad" role="region" aria-label="Registered participants table" :tabindex="initialLoad ? undefined : 0">
          <table class="admin-table participant-table">
            <thead><tr><th scope="col">Name</th><th scope="col">Passport</th><th scope="col">Email</th><th scope="col">WhatsApp</th>
              <th scope="col">Designation</th><th scope="col">Organisation</th><th scope="col">District</th><th scope="col">Build day</th><th scope="col">Status</th><th scope="col">Photo</th></tr></thead>
            <Transition name="admin-table-load">
              <AdminLoadingRows v-if="initialLoad" :columns="10" />
            </Transition>
            <AdminMotion v-if="!initialLoad" as="tbody" motion-key="participant-rows">
              <tr v-for="person in data?.participants" :key="person.id">
                <th scope="row">{{ person.name }}</th><td>@{{ person.handle }}<br>{{ person.passport_number }}</td>
                <td><a :href="`mailto:${person.email}`">{{ person.email }}</a></td><td>{{ person.phone ?? '—' }}</td>
                <td>{{ person.designation === 'other' ? person.designation_other ?? 'Not set' : person.designation }}</td>
                <td>{{ person.organisation ?? '—' }}</td><td>{{ person.district }}</td>
                <td>{{ buildathonLabels.get(person.buildathon) }}</td>
                <td>
                  <AdminStatusChip v-if="person.under18" :tone="person.guardian_consent ? undefined : 'waiting'"
                    :label="person.guardian_consent ? 'Under 18 · Guardian consent recorded' : 'Under 18 · Guardian consent missing'" />
                  <AdminStatusChip v-if="person.disqualified || !person.under18"
                    :label="person.disqualified ? 'Disqualified' : 'Active'" :tone="person.disqualified ? 'closed' : 'positive'" />
                </td>
                <td>
                  <template v-if="person.has_photo">
                    <button type="button" class="text-action photo-action" :disabled="!!photoBusy" :aria-busy="photoBusy === person.id"
                      aria-haspopup="dialog" @click="viewPhoto(person, $event)">View photo<span class="visually-hidden"> of {{ person.name }}</span></button>
                    <button type="button" class="text-action photo-action" :disabled="!!photoBusy" aria-haspopup="dialog"
                      @click="removePhoto(person)">Remove photo<span class="visually-hidden"> of {{ person.name }}</span></button>
                  </template>
                  <template v-else>—</template>
                </td>
              </tr>
            </AdminMotion>
          </table>
        </div>
        <p v-else class="admin-state admin-table-empty">No participants have registered yet.</p>
      </section>
    </template>

    <dialog ref="drawer" class="drawer" :class="{ 'admin-dialog-entering': drawerEntering }" aria-labelledby="entry-title"
      @animationend.self="!$event.pseudoElement && (drawerEntering = false)" @close="handleDrawerClose" @cancel="saving && $event.preventDefault()">
      <div v-if="selected" class="drawer-body">
        <header class="section-head drawer-head">
          <div class="heading">
            <p class="drawer-meta">Week {{ selected.week }} <AdminStatusChip :label="statuses[selected.status]" :tone="statusTones[selected.status]" /></p>
            <h2 id="entry-title" class="display-2">{{ selected.project_title }}</h2>
          </div>
          <div class="admin-actions">
            <button type="button" class="key" @click="decisionSection?.focus()">Go to decision</button>
            <button type="button" class="key" autofocus :disabled="saving" @click="drawer?.close()">Close</button>
          </div>
        </header>
        <p class="visually-hidden" role="status">{{ entryRefreshing ? 'Loading review entry…' : '' }}</p>
        <div class="drawer-details admin-load-stack" :aria-busy="entryRefreshing">
          <div class="drawer-details-content" :inert="entryRefreshing">
            <p><strong>{{ selected.team_name }}</strong> · Revision {{ selected.revision }}
              <template v-if="selected.week === 0"> · Warm-up</template></p>
            <p class="entry-text">{{ selected.summary }}</p>
            <p>Build type · {{ selected.build_type ? BUILD_TYPE_LABELS[selected.build_type] : 'Not set' }}</p>
            <p v-if="repoCheckLabel">{{ repoCheckLabel }}</p>
            <p>Bill of materials ₹{{ selected.bom_cost_inr.toLocaleString('en-IN') }}</p>
            <p v-if="selected.ai_used" class="entry-text"><strong>AI disclosure</strong> {{ selected.ai_disclosure }}</p>
            <div class="admin-actions">
              <a v-for="link in entryLinks" :key="link.label" :href="link.url!" class="key" target="_blank" rel="noopener noreferrer">{{ link.label }}</a>
              <button v-if="selected.proof_video_key" type="button" class="key request-key" :disabled="proofBusy" :aria-busy="proofBusy" @click="showProof(selected)">
                {{ proofUrl || proofRefreshing ? 'Refresh proof link' : 'Load proof video' }}
              </button>
            </div>
            <AdminOutcome :message="proofError" error />
            <p class="visually-hidden" role="status">{{ proofBusy ? 'Loading proof video link…' : '' }}</p>
            <div v-if="proofBusy || proofUrl" class="proof-frame" :aria-busy="proofBusy">
              <div class="proof-player admin-load-stack">
                <video v-if="proofUrl" :src="proofUrl" controls preload="metadata" aria-label="Uploaded proof video"
                  @error="proofError = 'Could not play the proof video. Try the link or refresh it.'" />
                <AdminLoadingOverlay :loading="proofBusy" />
              </div>
              <div class="proof-link admin-load-stack">
                <a v-if="proofUrl" class="admin-text-link" :href="proofUrl" target="_blank" rel="noopener noreferrer">Open uploaded proof in a new tab</a>
                <AdminLoadingOverlay :loading="proofBusy"><LoadingSkeleton :width="12" /></AdminLoadingOverlay>
              </div>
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
          </div>
          <AdminLoadingOverlay :loading="entryRefreshing">
            <div class="drawer-placeholder">
              <LoadingSkeleton :width="14" />
              <LoadingSkeleton :lines="3" />
              <LoadingSkeleton shape="block" :height="2.75" />
              <LoadingSkeleton :lines="3" />
            </div>
          </AdminLoadingOverlay>
        </div>

        <form ref="decisionSection" class="drawer-section decision" tabindex="-1" aria-labelledby="review-decision-title" @submit.prevent="saveDecision">
          <h3 id="review-decision-title">Review decision</h3>
          <AdminOutcome :message="reviewStatus" />
          <AdminOutcome :message="reviewError || loadError" error />
          <button v-if="conflicted && !saving" type="button" class="key key-red request-key" :disabled="loading || saving" :aria-busy="entryRefreshing" @click="load">
            Refresh entry
          </button>
          <fieldset :disabled="saving || !!findingBusy || conflicted || loading">
            <legend class="visually-hidden">Choose a decision</legend>
            <div class="decision-options">
              <label v-for="(label, value) in decisions" :key="value" class="choice">
                <input v-model="decision" type="radio" name="review-decision" :value="value" required />
                {{ label }}
              </label>
            </div>
            <label v-if="decision === 'rejected'" class="admin-field">Rejection reason
              <select v-model="reason" class="admin-input" required>
                <option value="" disabled>Select a reason</option>
                <option v-for="(label, value) in reasons" :key="value" :value="value">{{ label }}</option>
              </select>
            </label>
            <label class="admin-field">Note (optional)
              <textarea v-model="note" class="admin-input" :maxlength="MAX_LEN.long" rows="4" />
            </label>
            <label v-if="decision === 'accepted' && repoUnavailable" class="choice">
              <input v-model="overrideRepo" type="checkbox" /> Accept with GitHub check overridden
            </label>
            <button type="submit" class="key key-red request-key"
              :disabled="saving || !decision || (decision === 'rejected' && !reason)" :aria-busy="saving"
              :aria-haspopup="decision === 'rejected' ? 'dialog' : undefined">
              {{ decision ? decisions[decision] : 'Save decision' }}
            </button>
          </fieldset>
        </form>
      </div>
    </dialog>
    <dialog ref="photoDialog" class="photo-dialog" aria-labelledby="photo-dialog-title" @close="closePhoto">
      <div v-if="photo" class="photo-dialog-body">
        <h2 id="photo-dialog-title">{{ photo.name }} · passport photo</h2>
        <img :src="photo.url" :alt="`Passport photo of ${photo.name}`" width="600" height="771" />
        <p class="admin-count">Private to the participant and organizers. The link expires in 10 minutes.</p>
        <div class="photo-dialog-actions">
          <button type="button" class="key key-red request-key" :disabled="!!photoBusy" :aria-busy="photoBusy === photo.id"
            aria-haspopup="dialog" @click="removePhoto(photo)">Remove photo</button>
          <button type="button" class="key request-key" @click="photoDialog?.close()">Close</button>
        </div>
      </div>
    </dialog>
    <AdminConfirm ref="confirmation" />
  </div>
</template>

<style scoped>
.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  border: 0.0625rem solid var(--pn-ink);
  overflow: hidden;
}
.kpis div {
  container-type: inline-size;
  padding: 0.75rem;
  box-shadow: -0.0625rem 0 var(--pn-ink), 0 -0.0625rem var(--pn-ink);
}
.kpi-primary { background: var(--field-blue); color: var(--on-blue); }
.kpis dt { font-size: 0.8125rem; }
.kpi-placeholder { block-size: 0.8em; }
.kpis dd { min-block-size: 1lh; display: grid; align-items: center; margin: 0.25rem 0 0; font: 400 min(1.75rem, 24cqi) / var(--lh-display) var(--font-panel); }
.admin-section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; min-width: 0; }
.analytics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  align-items: start;
  gap: 0.875rem;
}
.admin-section + .admin-section { border-top: 0.125rem solid var(--pn-ink); padding-top: 1.25rem; }
.admin-section :is(h2, h3), .drawer h3 { font: 650 1.25rem / 1.3 var(--font-readout); }
.queue-table { --admin-table-min: 39rem; }
.queue-placeholder { --admin-placeholder-row: 5.25rem; }
.queue-table th[scope="row"] { width: 30%; min-width: 10rem; }
.queue-table td:nth-child(2) { width: 8rem; }
.build-title { display: block; margin-bottom: 0.25rem; }
.participant-table { --admin-table-min: 70rem; }
.participant-table .admin-chip { margin-block: 0.125rem; }
.photo-action { display: block; min-height: 2.75rem; }
.photo-dialog {
  width: min(100% - 2rem, 26rem);
  padding: 0;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  color: var(--pn-ink);
}
.photo-dialog::backdrop { background: color-mix(in srgb, var(--pn-ink) 65%, transparent); }
.photo-dialog-body { display: grid; gap: 0.75rem; padding: 1rem; }
.photo-dialog h2 { font: 650 1.125rem / 1.3 var(--font-readout); overflow-wrap: anywhere; }
.photo-dialog img { display: block; width: 100%; height: auto; aspect-ratio: 35 / 45; object-fit: cover; background: var(--color-white); }
.photo-dialog-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.text-action {
  border: 0; padding-inline: 0; background: transparent; text-align: start;
  font: inherit; text-decoration: underline; cursor: pointer;
}
.findings { padding: 0; margin: 0; list-style: none; }
.findings li {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
  gap: 0.75rem; padding: 0.875rem 0; border-bottom: 0.0625rem solid var(--admin-rule);
}
.findings li > div { display: grid; gap: 0.25rem; }
.drawer {
  position: fixed;
  inset: 0 0 0 auto;
  margin: 0;
  width: min(100%, 43rem);
  max-width: 100%;
  max-height: 100%;
  height: 100%;
  overflow: auto;
  overscroll-behavior: contain;
  border: 0;
  border-inline-start: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  color: var(--pn-ink);
  overflow-wrap: anywhere;
}
.drawer::backdrop { background: color-mix(in srgb, var(--pn-ink) 65%, transparent); }
.drawer-body { display: grid; gap: 0.75rem; padding-bottom: 1rem; }
.drawer-head {
  background: var(--field-yellow);
  border-bottom: 0.125rem solid var(--pn-ink);
}
.drawer-head, .drawer-body > :not(.drawer-head) { padding-inline: clamp(0.875rem, 3vw, 1.75rem); }
.drawer-head { padding-block: 1rem; align-items: start; }
.heading { flex: 1 1 15rem; min-width: 0; container-type: inline-size; }
.heading .display-2 { font-size: min(2.25rem, 9.5cqi); text-wrap: wrap; color: var(--field-blue); }
.drawer-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.5rem; }
.drawer-section { display: grid; gap: 0.5rem; border-top: 0.0625rem solid var(--admin-rule); padding-block: 0.875rem; }
.drawer-section ul { padding-inline-start: 1.25rem; }
.drawer-details-content, .drawer-placeholder { display: grid; align-content: start; gap: 0.75rem; }
.drawer-placeholder { padding-inline: clamp(0.875rem, 3vw, 1.75rem); }
.proof-player { aspect-ratio: 16 / 9; max-block-size: 45svh; background: var(--pn-ink); }
.proof-link { display: grid; align-items: center; min-block-size: 2.75rem; }
.proof-link .loading-skeleton { align-self: center; }
.drawer video { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: contain; }
.entry-text { white-space: pre-wrap; }
.decision { background: var(--admin-rest); }
.decision fieldset { display: grid; gap: 0.875rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.decision-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: 0.375rem;
}
.choice {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.375rem 0.625rem;
  border: 0.0625rem solid var(--pn-ink);
  background: var(--pn-enamel);
  font-weight: 600;
}
.choice:has(:checked) { border-color: var(--field-blue); background: var(--admin-lavender); color: var(--field-blue); }
.choice input { flex: none; width: 1rem; height: 1rem; accent-color: var(--field-blue); }
.decision .key { justify-self: start; }
@media (max-width: 48rem) {
  .drawer { border-inline-start: 0; }
}
@media (max-width: 68rem) {
  .participant-hint.admin-table-hint { display: block; }
}
</style>
