<script setup lang="ts">
import { DOCUMENTATION_CHECKLIST } from '~~/shared/sprint/constants'
import type { ReviewerQueueItem, SprintSessionUser } from '~~/shared/sprint/types'

definePageMeta({ layout: 'sprint-sheet' })

useHead({
  title: 'Organiser & Review Dashboard — Make with Makey',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

const { authHeaders, signInWithGoogle } = useSprintAuth()

const user = ref<SprintSessionUser | null>(null)
const activeTab = ref<'overview' | 'queue' | 'registrations' | 'teams' | 'submissions'>('queue')
const search = ref('')
const weekFilter = ref<string>('all')
const statusFilter = ref<string>('all')

const queueData = ref<{ configured: boolean, queue: ReviewerQueueItem[], auditLog: any[] } | null>(null)
const dashData = ref<any>(null)
const queueError = ref(false)
const notes = reactive<Record<string, string>>({})
const busyId = ref<string | null>(null)
const actionError = ref('')

async function loadAll() {
  const headers = await authHeaders()
  const sess = await $fetch<{ user: SprintSessionUser | null }>('/api/sprint/session', { headers })
  user.value = sess.user
  if (!sess.user?.isReviewer) return

  try {
    const [q, d] = await Promise.all([
      $fetch<{ configured: boolean, queue: ReviewerQueueItem[], auditLog: any[] }>('/api/sprint/review/queue', { headers }),
      $fetch<any>('/api/sprint/review/dashboard', { headers }),
    ])
    queueData.value = q
    dashData.value = d
    queueError.value = false
  } catch {
    queueError.value = true
  }
}

onMounted(loadAll)

function slaRemaining(deadlineIso: string): string {
  const diff = new Date(deadlineIso).getTime() - Date.now()
  if (diff <= 0) return 'SLA overdue'
  const hrs = Math.floor(diff / 3600000)
  const mins = Math.floor((diff % 3600000) / 60000)
  return `${hrs}h ${mins}m left`
}

async function decide(entryId: string, decision: 'accepted' | 'requires_action' | 'rejected' | 'spam_strike') {
  actionError.value = ''
  busyId.value = entryId
  try {
    const headers = await authHeaders()
    await $fetch('/api/sprint/review/decide', {
      method: 'POST',
      headers,
      body: { entryId, decision, note: notes[entryId] ?? '' },
    })
    await loadAll()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string }, statusMessage?: string }
    actionError.value = e?.data?.statusMessage || e?.statusMessage || 'Action failed.'
  } finally {
    busyId.value = null
  }
}

async function downloadCsv(type: 'registrations' | 'teams' | 'submissions') {
  const headers = await authHeaders()
  const csv = await $fetch<string>(`/api/sprint/review/export?type=${type}`, { headers })
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `makewithmakey-${type}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const filteredRegistrations = computed(() => {
  const q = search.value.trim().toLowerCase()
  return (dashData.value?.registrations ?? []).filter((r: any) =>
    !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || (r.githubUsername || '').toLowerCase().includes(q),
  )
})

const filteredSubmissions = computed(() => {
  const q = search.value.trim().toLowerCase()
  return (dashData.value?.submissions ?? []).filter((s: any) => {
    if (weekFilter.value !== 'all' && String(s.week) !== weekFilter.value) return false
    if (statusFilter.value !== 'all' && s.status !== statusFilter.value) return false
    if (q && !s.projectTitle.toLowerCase().includes(q) && !s.teamName.toLowerCase().includes(q)) return false
    return true
  })
})
</script>

<template>
  <div class="review-page">
    <section class="field field-yellow review-hero">
      <div class="wrap">
        <p class="label">Make with Makey · Organiser &amp; Reviewer Dashboard</p>
        <h1 class="display">Review &amp; Ops</h1>
      </div>
    </section>

    <section class="field field-paper review-body">
      <div class="wrap">
        <div v-if="!user" class="gate-card">
          <h2 class="display-2">Reviewer sign-in required</h2>
          <div class="gate-actions">
            <button type="button" class="key key-red" @click="signInWithGoogle('/makewithmakey/review')">Continue with Google</button>
          </div>
        </div>

        <div v-else-if="queueError || !user.isReviewer" class="gate-card" role="alert">
          <h2 class="display-2">Access restricted</h2>
          <p class="copy">
            Signed in as {{ user.email || user.githubUsername }}. This dashboard is restricted to authorised sprint reviewers.
          </p>
        </div>

        <template v-else>
          <div class="dash-bar">
            <div class="dash-tabs" role="tablist">
              <button type="button" role="tab" class="chip" :class="{ 'is-active': activeTab === 'overview' }" @click="activeTab = 'overview'">Overview</button>
              <button type="button" role="tab" class="chip" :class="{ 'is-active': activeTab === 'queue' }" @click="activeTab = 'queue'">Review Queue ({{ queueData?.queue?.length ?? 0 }})</button>
              <button type="button" role="tab" class="chip" :class="{ 'is-active': activeTab === 'registrations' }" @click="activeTab = 'registrations'">Registrations</button>
              <button type="button" role="tab" class="chip" :class="{ 'is-active': activeTab === 'teams' }" @click="activeTab = 'teams'">Teams &amp; Progress</button>
              <button type="button" role="tab" class="chip" :class="{ 'is-active': activeTab === 'submissions' }" @click="activeTab = 'submissions'">Submissions</button>
            </div>
            <div class="export-bar">
              <button type="button" class="chip" @click="downloadCsv('registrations')">Export Registrations CSV</button>
              <button type="button" class="chip" @click="downloadCsv('teams')">Export Teams CSV</button>
              <button type="button" class="chip" @click="downloadCsv('submissions')">Export Submissions CSV</button>
            </div>
          </div>

          <p v-if="actionError" class="field-error" role="alert">{{ actionError }}</p>

          <!-- OVERVIEW -->
          <div v-if="activeTab === 'overview' && dashData?.overview" class="overview-grid">
            <div class="stat-box"><span class="label">Participants</span><strong>{{ dashData.overview.totalParticipants }}</strong></div>
            <div class="stat-box"><span class="label">Total Teams</span><strong>{{ dashData.overview.totalTeams }}</strong></div>
            <div class="stat-box"><span class="label">Solo / Duo</span><strong>{{ dashData.overview.soloTeams }} / {{ dashData.overview.duoTeams }}</strong></div>
            <div class="stat-box"><span class="label">Total Submissions</span><strong>{{ dashData.overview.totalSubmissions }}</strong></div>
            <div class="stat-box"><span class="label">Pending Review</span><strong>{{ dashData.overview.pendingReview }}</strong></div>
            <div class="stat-box"><span class="label">Accepted</span><strong>{{ dashData.overview.accepted }}</strong></div>
            <div class="stat-box"><span class="label">Requires Action</span><strong>{{ dashData.overview.requiresAction }}</strong></div>
            <div class="stat-box"><span class="label">Rejected</span><strong>{{ dashData.overview.rejected }}</strong></div>
          </div>

          <!-- REVIEW QUEUE -->
          <template v-else-if="activeTab === 'queue'">
            <p v-if="!queueData?.queue?.length" class="copy">No submissions in the queue yet.</p>
            <ol v-else class="queue-list">
              <li v-for="item in queueData.queue" :key="item.id" class="queue-card">
                <div class="queue-head">
                  <div>
                    <span class="label">Week {{ item.week }} · {{ item.city }}, {{ item.district }}</span>
                    <h2 class="display-3">{{ item.projectTitle }}</h2>
                  </div>
                  <div class="queue-meta">
                    <span class="status-pill">{{ item.status }}</span>
                    <span class="sla-tag">{{ slaRemaining(item.slaDeadlineAt) }}</span>
                  </div>
                </div>
                <p class="copy queue-summary">{{ item.summary }}</p>
                <dl class="queue-links">
                  <div><dt class="label">Submitted</dt><dd>{{ new Date(item.submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) }} IST</dd></div>
                  <div><dt class="label">Repository</dt><dd><a :href="item.repoUrl" target="_blank" rel="noopener noreferrer">{{ item.repoUrl }}</a></dd></div>
                  <div><dt class="label">Demo video</dt><dd><a :href="item.videoUrl" target="_blank" rel="noopener noreferrer">Open video</a></dd></div>
                  <div><dt class="label">BOM Cost</dt><dd>INR {{ item.bomCostInr }}</dd></div>
                </dl>
                <div v-if="item.repoChecks" class="auto-check">
                  <p class="label">Automated checks</p>
                  <p>{{ item.repoChecks.notes.join(' ') || 'Passed automated README and licence checks.' }}</p>
                </div>
                <p class="doc-count">Documentation checklist confirmed: {{ item.checklistConfirmed.length }} / {{ DOCUMENTATION_CHECKLIST.length }}</p>
                <div class="review-controls">
                  <label :for="`note-${item.id}`" class="label">Reviewer feedback (mandatory for Requires action / Reject)</label>
                  <textarea :id="`note-${item.id}`" v-model="notes[item.id]" class="note-input" rows="2" maxlength="1000" />
                  <div class="review-actions">
                    <button type="button" class="key key-red" :disabled="busyId === item.id" @click="decide(item.id, 'accepted')">Accept &amp; Stamp</button>
                    <button type="button" class="key" :disabled="busyId === item.id" @click="decide(item.id, 'requires_action')">Requires action</button>
                    <button type="button" class="chip" :disabled="busyId === item.id" @click="decide(item.id, 'rejected')">Reject</button>
                    <button type="button" class="chip" :disabled="busyId === item.id" @click="decide(item.id, 'spam_strike')">Spam strike</button>
                  </div>
                </div>
              </li>
            </ol>
          </template>

          <!-- REGISTRATIONS -->
          <template v-else-if="activeTab === 'registrations'">
            <input v-model="search" type="search" class="search-input" placeholder="Search name, email, or GitHub..." />
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Name</th><th>Email</th><th>GitHub</th><th>Team</th><th>District</th><th>Mode</th><th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in filteredRegistrations" :key="r.id">
                    <td>{{ r.name }}</td>
                    <td>{{ r.email }}</td>
                    <td>{{ r.githubUsername ? `@${r.githubUsername}` : 'Unlinked' }}</td>
                    <td>{{ r.teamName }} ({{ r.teamType }})</td>
                    <td>{{ r.district }}</td>
                    <td>{{ r.buildAthonPref }}</td>
                    <td>{{ r.participationStatus }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- TEAMS & PROGRESS MATRIX -->
          <template v-else-if="activeTab === 'teams'">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Team</th><th>Type</th><th>Leader</th><th>W1</th><th>W2</th><th>W3</th><th>W4</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="t in dashData?.teams ?? []" :key="t.id">
                    <td>{{ t.teamName }}</td>
                    <td>{{ t.teamType }}</td>
                    <td>{{ t.leaderName }}</td>
                    <td>{{ t.weeks[1] }}</td>
                    <td>{{ t.weeks[2] }}</td>
                    <td>{{ t.weeks[3] }}</td>
                    <td>{{ t.weeks[4] }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- SUBMISSIONS -->
          <template v-else-if="activeTab === 'submissions'">
            <div class="filter-row">
              <input v-model="search" type="search" class="search-input" placeholder="Search project or team..." />
              <select v-model="weekFilter" class="filter-select">
                <option value="all">All weeks</option>
                <option value="0">Week 0</option>
                <option value="1">Week 1</option>
                <option value="2">Week 2</option>
                <option value="3">Week 3</option>
                <option value="4">Week 4</option>
              </select>
              <select v-model="statusFilter" class="filter-select">
                <option value="all">All statuses</option>
                <option value="pending_review">Pending review</option>
                <option value="accepted">Accepted</option>
                <option value="requires_action">Requires action</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Week</th><th>Project</th><th>Team</th><th>Repo</th><th>Status</th><th>Reviewer</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="s in filteredSubmissions" :key="s.id">
                    <td>W{{ s.week }}</td>
                    <td>{{ s.projectTitle }}</td>
                    <td>{{ s.teamName }}</td>
                    <td><a :href="s.repoUrl" target="_blank" rel="noopener noreferrer">Repo</a></td>
                    <td>{{ s.status }}</td>
                    <td>{{ s.reviewer }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.review-hero { padding: clamp(2.5rem, 6vw, 4.5rem) 0; }
.review-body { padding: 2.5rem 0 5rem; }
.gate-card { max-width: 40rem; padding: 2rem; border: 2px solid var(--pn-ink); background: var(--color-white); display: grid; gap: 1rem; justify-items: start; }
.gate-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.dash-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 2px solid var(--pn-ink); }
.dash-tabs, .export-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.chip.is-active { background: var(--field-blue); color: var(--field-yellow); border-color: var(--field-blue); }
.overview-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 1rem; }
.stat-box { padding: 1.25rem; border: 2px solid var(--pn-ink); background: var(--color-white); display: grid; gap: 0.35rem; }
.stat-box strong { font-family: var(--font-panel); font-size: 2rem; color: var(--field-blue); }
.queue-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 1.5rem; }
.queue-card { padding: 1.75rem; border: 2px solid var(--pn-ink); background: var(--color-white); }
.queue-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.queue-meta { display: flex; gap: 0.75rem; align-items: center; }
.status-pill, .sla-tag { padding: 0.25rem 0.6rem; border: 1.5px solid var(--pn-ink); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; }
.queue-summary { margin-top: 0.85rem; }
.queue-links { margin: 1.25rem 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.9rem; padding: 1rem 0; border-top: 1px solid var(--color-hairline); border-bottom: 1px solid var(--color-hairline); }
.queue-links a, .data-table a { color: var(--field-blue); text-decoration: underline; word-break: break-all; }
.auto-check, .doc-count { margin-top: 0.9rem; font-size: 0.95rem; }
.review-controls { margin-top: 1.25rem; display: grid; gap: 0.6rem; }
.note-input, .search-input, .filter-select { padding: 0.65rem; border: 2px solid var(--pn-ink); font-family: var(--font-readout); font-size: 1rem; background: var(--color-white); }
.filter-row { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 1rem; }
.search-input { min-width: 16rem; margin-bottom: 1rem; }
.review-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.field-error { margin-bottom: 1rem; color: var(--color-red-cta); font-weight: 700; }
.table-wrap { overflow-x: auto; border: 2px solid var(--pn-ink); background: var(--color-white); }
.data-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
.data-table th, .data-table td { padding: 0.75rem; text-align: left; border-bottom: 1px solid var(--color-hairline); }
.data-table th { background: var(--bg-grouped); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; }
</style>
