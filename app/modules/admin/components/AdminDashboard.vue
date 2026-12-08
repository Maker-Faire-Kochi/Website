<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import {
  fetchInterestResponses,
  leaveIfLocked,
  localDayKey,
  responsesToCsv,
  updateInterestStatus,
  useInterestAnalytics,
} from '../composables/useInterestAnalytics'
import type { InterestResponseRow } from '~~/shared/interest/types'
import { PARTICIPATION, STATUSES } from '~~/shared/interest/constants'
import AdminBarChart from './AdminBarChart.vue'
import AdminConfirm from './AdminConfirm.vue'
import AdminCount from './AdminCount.vue'
import AdminDonut from './AdminDonut.vue'
import AdminHeatmap from './AdminHeatmap.vue'
import AdminLineChart from './AdminLineChart.vue'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'
import AdminLoadingRows from './AdminLoadingRows.vue'
import AdminOutcome from './AdminOutcome.vue'
import AdminPipeline from './AdminPipeline.vue'
import AdminSparkline from './AdminSparkline.vue'

const tab = ref<'summary' | 'responses'>('summary')
const rows = ref<InterestResponseRow[]>([])
const loading = ref(false)
const error = ref('')
const actionError = ref('')
const actionStatus = ref('')
const updating = ref(new Set<string>())
const filterStatus = ref('')
const statusFilter = ref<HTMLSelectElement | null>(null)
const confirmation = ref<InstanceType<typeof AdminConfirm> | null>(null)
const filterPart = ref('')
const search = ref('')
const openId = ref<string | null>(null)
const ownerOk = ref(false)
const auth = useAdminAuth()
const { email } = auth
const copied = ref(false)
const exporting = ref(false)
const initialLoad = computed(() => !ownerOk.value && !error.value)
const request = useAdminPage(auth, '/admin', () => {
  rows.value = []
  openId.value = null
  search.value = ''
  ownerOk.value = false
  loading.value = false
  error.value = ''
  actionError.value = ''
  actionStatus.value = ''
  updating.value.clear()
  copied.value = false
  exporting.value = false
}, load)

const {
  summary,
  participation,
  location,
  selfDescribe,
  heardFrom,
  projectCategories,
  volunteerAreas,
  weekCompare,
  series30,
  series14,
  heatmap,
  hasProject,
  volunteerTime,
  orgCollaborate,
  pipeline,
  combos,
  depth,
} = useInterestAnalytics(rows)

const range = ref<14 | 30>(30)
const trend = computed(() => (range.value === 30 ? series30.value : series14.value))
const spark = computed(() => series14.value.map((d) => d.count))
const sparkCum = computed(() => series14.value.map((d) => d.cumulative))

/** Participation counts per role, as 14-day daily series for the sparklines. */
function roleSpark(role: string) {
  const days = series14.value.map((d) => d.key)
  const idx = new Map(days.map((k, i) => [k, i]))
  const out = days.map(() => 0)
  for (const r of rows.value) {
    if (!r.participation.includes(role)) continue
    const d = new Date(r.created_at)
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const i = idx.get(k)
    if (i !== undefined) out[i]! += 1
  }
  return out
}

const kpis = computed(() => [
  { l: 'Total responses', n: summary.value.total, spark: sparkCum.value, big: true },
  { l: 'Last 7 days', n: weekCompare.value.cur, delta: weekCompare.value.delta, spark: spark.value },
  { l: 'Today', n: summary.value.today },
  { l: 'Unreviewed', n: summary.value.newCount, alert: summary.value.newCount > 0 },
  { l: 'Exhibit intent', n: summary.value.exhibit, spark: roleSpark('exhibit') },
  { l: 'Volunteer', n: summary.value.volunteer, spark: roleSpark('volunteer') },
  { l: 'Workshop', n: summary.value.workshop, spark: roleSpark('workshop') },
  { l: 'Sponsor / partner', n: summary.value.sponsor, spark: roleSpark('sponsor') },
])

const gauges = computed(() => [
  { l: 'From Kerala', v: depth.value.local },
  { l: 'Reviewed', v: depth.value.reviewed },
  { l: 'Left a phone', v: depth.value.phone },
  { l: 'Described a project', v: depth.value.project },
  { l: 'In an organisation', v: depth.value.org },
])

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return rows.value.filter((r) => {
    if (filterStatus.value && r.status !== filterStatus.value) return false
    if (filterPart.value && !r.participation.includes(filterPart.value)) return false
    if (!q) return true
    return (
      r.name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      (r.org_name || '').toLowerCase().includes(q)
    )
  })
})

const formUrl = computed(() => {
  if (import.meta.client) return `${window.location.origin}/interestform`
  return '/interestform'
})

async function load() {
  const signal = request()
  if (!signal || loading.value || updating.value.size) return
  loading.value = true
  error.value = ''
  try {
    const responses = await fetchInterestResponses(signal)
    if (signal.aborted) return
    rows.value = responses
    ownerOk.value = true
  } catch (e: unknown) {
    if (signal.aborted || await leaveIfLocked(e, '/admin')) return
    if (!signal.aborted) error.value = e instanceof Error ? e.message : 'Failed to load'
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function setStatus(row: InterestResponseRow, event: Event) {
  const select = event.target as HTMLSelectElement
  const status = select.value as InterestResponseRow['status']
  const signal = request()
  const hadFocus = document.activeElement === select
  if (!signal || loading.value || updating.value.has(row.id) || status === row.status) {
    select.value = row.status
    return
  }
  if (status === 'archived') {
    const confirmed = await confirmation.value?.ask('Archive response', `Archive the response from ${row.name}?`)
    if (!confirmed || signal.aborted) {
      select.value = row.status
      return
    }
  }
  updating.value.add(row.id)
  actionError.value = ''
  actionStatus.value = ''
  try {
    await updateInterestStatus(row.id, status)
    if (signal.aborted) return
    row.status = status
    actionStatus.value = `Status saved for ${row.name}.`
  } catch (e: unknown) {
    if (signal.aborted || await leaveIfLocked(e, '/admin')) return
    if (!signal.aborted) {
      select.value = row.status
      actionError.value = e instanceof Error ? e.message : 'Could not update status'
    }
  } finally {
    if (!signal.aborted) {
      updating.value.delete(row.id)
      if (hadFocus) {
        await nextTick()
        if (!signal.aborted && document.activeElement === document.body) {
          const target = select.isConnected ? select : statusFilter.value
          target?.focus()
        }
      }
    }
  }
}

async function copyFormLink() {
  actionError.value = ''
  try {
    await navigator.clipboard.writeText(formUrl.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    actionError.value = 'Could not copy the form link. Open the form to copy its address.'
  }
}

async function downloadCsv() {
  const signal = request()
  if (!signal || !ownerOk.value || exporting.value) return
  const responses = filtered.value.slice()
  exporting.value = true
  actionError.value = ''
  try {
    // Let the browser paint the busy key before serializing the rows on the main thread.
    await new Promise(resolve => setTimeout(resolve, 32))
    if (signal.aborted) return
    const csv = responsesToCsv(responses)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `interest-responses-${localDayKey(new Date())}.csv`
    try {
      a.click()
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    if (!signal.aborted) actionError.value = 'Could not download the responses CSV. Try again.'
  } finally {
    if (!signal.aborted) exporting.value = false
  }
}

function partLabel(values: string[]) {
  return values
    .map((v) => PARTICIPATION.find((p) => p.value === v)?.label || v)
    .join(', ')
}

function clearFilters() {
  search.value = ''
  filterStatus.value = ''
  filterPart.value = ''
}

function toggleDetails(id: string) {
  openId.value = openId.value === id ? null : id
}
</script>

<template>
  <div class="admin-page">
    <header class="admin-mast">
      <div>
        <h1 class="display">Interest dashboard</h1>
        <div v-if="ownerOk || initialLoad" class="admin-load-stack admin-mast-counts" :aria-busy="initialLoad">
          <span :inert="initialLoad"><strong><AdminCount v-if="ownerOk" :value="summary.total" motion-key="header-responses" /></strong> responses
            · <strong><AdminCount v-if="ownerOk" :value="summary.newCount" motion-key="header-unreviewed" /></strong> unreviewed</span>
          <AdminLoadingOverlay :loading="initialLoad">
            <span class="admin-count-placeholder"><LoadingSkeleton :width="6" /><LoadingSkeleton :width="7" /></span>
          </AdminLoadingOverlay>
        </div>
        <p v-if="email || initialLoad" class="admin-count">
          <LoadingSkeleton v-if="initialLoad" :width="11" :height="1.3125" />
          <template v-else>Signed in as {{ email }}</template>
        </p>
      </div>
      <div class="admin-actions">
        <a class="key" :href="formUrl" target="_blank" rel="noopener">Open form</a>
        <button type="button" class="key" @click="copyFormLink">
          {{ copied ? 'Copied' : 'Copy link' }}
        </button>
        <button type="button" class="key request-key" :disabled="initialLoad || loading || !!updating.size" :aria-busy="loading" @click="load">Refresh</button>
      </div>
    </header>

    <p class="visually-hidden" role="status">{{ initialLoad ? 'Loading responses…' : loading ? 'Refreshing responses…' : '' }}</p>
    <div v-if="error" class="admin-state" data-tone="attention">
      <p role="alert">{{ error }}</p>
      <button type="button" class="key key-red" :disabled="loading || !!updating.size" @click="load">Retry loading responses</button>
    </div>
    <AdminOutcome :message="actionError" error />
    <AdminOutcome :message="copied ? 'Form link copied.' : actionStatus" />

    <template v-if="ownerOk || initialLoad">
      <div class="tabs" role="group" aria-label="Dashboard view">
        <button
          type="button"
          class="a-tab"
          :class="{ active: tab === 'summary' }"
          :aria-pressed="tab === 'summary'"
          @click="tab = 'summary'"
        >
          Summary
        </button>
        <button
          type="button"
          class="a-tab"
          :class="{ active: tab === 'responses' }"
          :aria-pressed="tab === 'responses'"
          @click="tab = 'responses'"
        >
          Responses
        </button>
      </div>

      <!-- SUMMARY -->
      <div v-show="tab === 'summary'" class="summary" :aria-busy="initialLoad">
        <p v-if="!initialLoad && !rows.length" class="admin-state">No responses yet. New submissions will appear here after a refresh.</p>
        <template v-else>
          <dl class="kpi-grid">
            <div
              v-for="k in kpis"
              :key="k.l"
              class="kpi"
              :class="{ 'kpi-big': k.big, 'kpi-alert': k.alert }"
            >
              <dt class="kpi-l">
                {{ k.l }}
                <span v-if="!initialLoad && k.delta !== undefined" class="delta" :class="k.delta >= 0 ? 'up' : 'down'">
                  {{ k.delta >= 0 ? '▲' : '▼' }} {{ Math.abs(k.delta) }}%
                </span>
              </dt>
              <dd class="kpi-n">
                <LoadingSkeleton v-if="initialLoad" class="kpi-placeholder" :width="2.25" />
                <AdminCount v-else :value="k.n" :motion-key="k.l" />
              </dd>
              <dd v-if="k.spark" class="kpi-spark">
                <LoadingSkeleton v-if="initialLoad" shape="block" :height="1.875" />
                <AdminSparkline v-else :values="k.spark" :motion-key="k.l" />
              </dd>
            </div>
          </dl>

          <div class="range" role="group" aria-label="Chart date range">
            <span class="range-l">Range</span>
            <button type="button" class="a-tab sm" :class="{ active: range === 14 }" :aria-pressed="range === 14" @click="range = 14">14 days</button>
            <button type="button" class="a-tab sm" :class="{ active: range === 30 }" :aria-pressed="range === 30" @click="range = 30">30 days</button>
          </div>

          <div class="row row-trend">
            <AdminLineChart :loading="initialLoad" fig="01" title="Responses over time" :days="trend" />
            <section class="a-panel gauges">
              <header class="a-head">
                <span class="a-fig">Fig. 02</span>
                <h3 class="a-title">Response depth</h3>
                <span class="a-meta"><LoadingSkeleton v-if="initialLoad" :width="5" /><template v-else>{{ depth.avgRoles }} roles each</template></span>
              </header>
              <div class="admin-load-stack">
                <ul class="gauge-list" :inert="initialLoad">
                  <li v-for="g in gauges" :key="g.l" class="gauge">
                    <span class="gauge-l">{{ g.l }}</span>
                    <span class="gauge-v">{{ g.v }}%</span>
                    <span class="gauge-track" aria-hidden="true">
                      <span class="gauge-fill" :style="{ width: `${g.v}%` }" />
                      <span v-for="t in 9" :key="t" class="gauge-tick" :style="{ left: `${t * 10}%` }" />
                    </span>
                  </li>
                </ul>
                <AdminLoadingOverlay :loading="initialLoad" />
              </div>
            </section>
          </div>

          <AdminPipeline :loading="initialLoad" fig="03" title="Review pipeline" :rows="pipeline" />

          <div class="row row-3">
            <AdminDonut :loading="initialLoad" fig="04" title="Where from" :rows="location" />
            <AdminDonut :loading="initialLoad" fig="05" title="Has a project" :rows="hasProject" />
            <AdminDonut :loading="initialLoad" fig="06" title="Volunteer time" :rows="volunteerTime" />
          </div>

          <AdminHeatmap :loading="initialLoad" fig="07" title="When people apply" :grid="heatmap" />

          <div class="charts">
            <AdminBarChart :loading="initialLoad" fig="08" title="How they want to take part" :rows="participation" tone="blue" />
            <AdminBarChart :loading="initialLoad" fig="09" title="Who they are" :rows="selfDescribe" tone="ink" />
            <AdminBarChart :loading="initialLoad" fig="10" title="Roles ticked together" :rows="combos" empty="Nobody has picked two roles yet" />
            <AdminBarChart :loading="initialLoad" fig="11" title="How they heard" :rows="heardFrom" />
            <AdminBarChart v-if="projectCategories.length" fig="12" title="Project categories" :rows="projectCategories" tone="ink" />
            <AdminBarChart v-if="volunteerAreas.length" fig="13" title="Volunteer areas" :rows="volunteerAreas" />
            <AdminDonut v-if="orgCollaborate.length" fig="14" title="Org wants to collaborate" :rows="orgCollaborate" />
          </div>

          <p class="hint">
            <LoadingSkeleton v-if="initialLoad" :width="16" />
            <template v-else>{{ summary.withProject }} respondent(s) said they already have a project to showcase.</template>
          </p>
        </template>
      </div>

      <!-- RESPONSES inbox -->
      <section v-show="tab === 'responses'" class="responses" :aria-busy="initialLoad" aria-labelledby="interest-responses-title">
        <h2 id="interest-responses-title" class="visually-hidden">Responses</h2>
        <div class="admin-filters" role="group" aria-label="Filter responses">
          <label class="admin-field">Search
            <input v-model="search" class="admin-input" type="search" placeholder="Name, email or organization" />
          </label>
          <label class="admin-field">Status
            <select ref="statusFilter" v-model="filterStatus" class="admin-input">
              <option value="">All statuses</option>
              <option v-for="s in STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </label>
          <label class="admin-field">Participation
            <select v-model="filterPart" class="admin-input">
              <option value="">All roles</option>
              <option v-for="p in PARTICIPATION" :key="p.value" :value="p.value">{{ p.label }}</option>
            </select>
          </label>
        </div>
        <div class="admin-actions response-tools">
          <LoadingSkeleton v-if="initialLoad" :width="8" />
          <p v-else class="admin-count" role="status">{{ filtered.length }} of {{ rows.length }} responses</p>
          <button type="button" class="key key-red request-key" :disabled="initialLoad || exporting" :aria-busy="exporting" @click="downloadCsv">
            Download responses CSV
          </button>
        </div>

        <p v-if="initialLoad || filtered.length" class="admin-count admin-table-hint">Scroll the table to see all columns.</p>
        <div v-if="initialLoad || filtered.length" class="admin-table-wrap" :aria-busy="initialLoad" role="region" aria-label="Interest responses table" :tabindex="initialLoad ? undefined : 0">
          <table class="admin-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Participation</th>
                <th scope="col">Received</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <Transition name="admin-table-load">
              <AdminLoadingRows v-if="initialLoad" :columns="5" />
            </Transition>
            <AdminMotion v-if="!initialLoad" as="tbody" motion-key="interest-rows" :active="tab === 'responses'">
              <template v-for="r in filtered" :key="r.id">
                <tr class="row-item" :class="{ open: openId === r.id }" @click="toggleDetails(r.id)">
                  <th scope="row">
                    <button type="button" class="key detail-key" :aria-expanded="openId === r.id"
                      :aria-label="`${openId === r.id ? 'Hide' : 'View'} response from ${r.name}`" @click.stop="toggleDetails(r.id)">
                      {{ r.name }} <span aria-hidden="true">{{ openId === r.id ? '−' : '+' }}</span>
                    </button>
                  </th>
                  <td>
                    <a :href="`mailto:${r.email}`" @click.stop>{{ r.email }}</a>
                  </td>
                  <td class="parts-cell">{{ partLabel(r.participation) }}</td>
                  <td class="received">{{ new Date(r.created_at).toLocaleString() }}</td>
                  <td @click.stop>
                    <select
                      class="admin-input admin-chip status"
                      :data-tone="r.status === 'new' ? 'waiting' : r.status === 'archived' ? 'closed' : r.status === 'contacted' ? 'positive' : undefined"
                      :value="r.status"
                      :disabled="loading || updating.has(r.id)"
                      :aria-busy="updating.has(r.id)"
                      :aria-label="`Status for ${r.name}`"
                      @change="setStatus(r, $event)"
                    >
                      <option v-for="s in STATUSES" :key="s.value" :value="s.value">
                        {{ s.label }}
                      </option>
                    </select>
                  </td>
                </tr>
                <tr v-if="openId === r.id" class="detail">
                  <td colspan="5">
                    <dl>
                      <div><dt>Location</dt><dd>{{ r.location }}</dd></div>
                      <div>
                        <dt>Describes</dt>
                        <dd>
                          {{ r.self_describe
                          }}{{ r.self_describe_other ? ` — ${r.self_describe_other}` : '' }}
                        </dd>
                      </div>
                      <div v-if="r.make_possible">
                        <dt>Make possible</dt>
                        <dd>{{ r.make_possible }}</dd>
                      </div>
                      <div v-if="r.contribute_text">
                        <dt>Contribute</dt>
                        <dd>{{ r.contribute_text }}</dd>
                      </div>
                      <div v-if="r.project_description">
                        <dt>Project</dt>
                        <dd>{{ r.project_description }}</dd>
                      </div>
                      <div v-if="r.project_categories?.length">
                        <dt>Categories</dt>
                        <dd>{{ r.project_categories.join(', ') }}</dd>
                      </div>
                      <div v-if="r.volunteer_areas?.length">
                        <dt>Volunteer</dt>
                        <dd>
                          {{ r.volunteer_areas.join(', ') }} ({{ r.volunteer_time }})
                        </dd>
                      </div>
                      <div v-if="r.org_name">
                        <dt>Org</dt>
                        <dd>{{ r.org_name }} — collab: {{ r.org_collaborate }}</dd>
                      </div>
                      <div v-if="r.heard_from">
                        <dt>Heard from</dt>
                        <dd>
                          {{ r.heard_from
                          }}{{ r.heard_from_other ? ` — ${r.heard_from_other}` : '' }}
                        </dd>
                      </div>
                      <div v-if="r.anything_else">
                        <dt>Else</dt>
                        <dd>{{ r.anything_else }}</dd>
                      </div>
                      <div v-if="r.phone"><dt>Phone</dt><dd>{{ r.phone }}</dd></div>
                    </dl>
                  </td>
                </tr>
              </template>
            </AdminMotion>
          </table>
        </div>
        <div v-else class="admin-state admin-table-empty">
          <p>{{ rows.length ? 'No responses match your search and filters.' : 'No responses yet. Share the interest form to start collecting responses.' }}</p>
          <button v-if="rows.length" type="button" class="key" @click="clearFilters">Clear filters</button>
        </div>
      </section>
    </template>
    <AdminConfirm ref="confirmation" />
  </div>
</template>

<style scoped>
.tabs, .range { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; }
.tabs { border-bottom: 0.0625rem solid var(--pn-ink); }
.a-tab {
  min-height: 2.75rem;
  padding: 0.45rem 0.85rem;
  border: 0.0625rem solid transparent;
  background: transparent;
  color: var(--pn-ink);
  font: 600 0.875rem / 1.25 var(--font-readout);
  cursor: pointer;
}
.a-tab:hover { background: var(--admin-rest); }
.a-tab.active { background: var(--field-blue); color: var(--on-blue); }
.summary, .responses { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; min-width: 0; }
.response-tools { justify-content: space-between; }
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  margin: 0;
  background: var(--pn-enamel);
  border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.08);
  overflow: hidden;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1rem 1.1rem 1.1rem;
  box-shadow: -1px 0 0 var(--pn-ink), 0 -1px 0 var(--pn-ink);
}
.kpi-big { --admin-spark-dot: var(--field-yellow); background: var(--pn-ink); color: #fff; }
.kpi-big .kpi-l { color: var(--pn-label-deep); }
.kpi-big .kpi-n { color: #fff; }
.kpi-alert { box-shadow: -1px 0 0 var(--pn-ink), 0 -1px 0 var(--pn-ink), inset 0 0.25rem 0 var(--field-yellow); }
.kpi-l {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pn-label);
}
.delta { letter-spacing: 0; font-weight: 500; }
.delta.up { color: var(--field-blue); }
.delta.down { color: var(--pn-ink); }
.kpi-n {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: 2.6rem;
  line-height: var(--lh-display);
  color: var(--pn-ink);
}
.kpi-n { min-block-size: 1lh; display: grid; align-items: center; }
.kpi-placeholder { block-size: 0.8em; }
.kpi-spark { margin: auto 0 0; }
.range { display: flex; align-items: center; gap: 0.25rem; }
.range-l { margin-right: 0.5rem; font-size: 0.66rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--pn-label); }
.row { display: grid; gap: 1.25rem; }
.row-trend { grid-template-columns: minmax(0, 2fr) minmax(16rem, 1fr); }
.row-3 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
.gauge-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
.gauge { display: grid; grid-template-columns: 1fr auto; row-gap: 0.35rem; font-size: 0.75rem; }
.gauge-l { text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.68rem; }
.gauge-v { font-family: var(--font-panel); font-weight: 400; font-size: 1.2rem; line-height: 1; }
.gauge-track { position: relative; grid-column: 1 / -1; height: 10px; border: 1px solid var(--pn-ink); }
.gauge-fill { position: absolute; inset: 0 auto 0 0; background: repeating-linear-gradient(-45deg, var(--color-cyan) 0 3px, color-mix(in srgb, var(--color-cyan), var(--color-white)) 3px 6px); }
.gauge-tick { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(34, 34, 34, 0.25); }
.charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 1.25rem;
}
.hint { margin: 0; font-size: 0.78rem; color: var(--pn-label); }

.kpi { container-type: inline-size; }
.kpi-n { font-size: min(2.6rem, 23cqi); overflow-wrap: anywhere; }
.row-item { cursor: pointer; }
.admin-table .row-item:is(:hover, .open) { background: var(--admin-lavender); }
.admin-table .detail-key {
  justify-content: space-between;
  color: var(--field-blue);
  border-color: transparent;
  text-align: start;
  text-transform: none;
  letter-spacing: normal;
  padding-inline: 0.25rem;
}
.admin-table th[scope="row"] { min-width: 9rem; }
.admin-table .parts-cell { max-width: 16rem; }
.admin-table .received { color: var(--pn-label); }
.admin-input.admin-chip.status {
  width: auto;
  font-size: max(16px, 1rem);
}
.status option { background: var(--pn-enamel); color: var(--pn-ink); }
.detail td { background: var(--admin-rest); }
.detail dl { display: grid; gap: 0.65rem; margin: 0; max-width: 100%; }
.detail dl > div { display: grid; grid-template-columns: minmax(0, 7rem) minmax(0, 1fr); gap: 0.75rem; }
.detail dt { font-size: 0.8125rem; color: var(--pn-label); font-weight: 650; }
.detail dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }

@media (max-width: 60rem) {
  .row-trend { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 56rem) {
  .detail dl { max-width: min(28rem, calc(100vw - 4rem)); }
}
@media (max-width: 28rem) {
  .detail dl > div { grid-template-columns: minmax(0, 1fr); gap: 0.15rem; }
}
</style>
