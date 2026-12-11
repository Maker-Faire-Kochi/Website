<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue'
import {
  EVENT_DECISIONS, EVENT_MAX, EVENT_STATUSES, eventTypeLabel, mapsLink,
  type EventDecision, type EventRow, type EventStatus,
} from '~~/shared/mwm/events'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import { AdminFetchError, adminFetch, leaveIfLocked } from '../composables/useInterestAnalytics'
import AdminConfirm from './AdminConfirm.vue'
import AdminCount from './AdminCount.vue'
import AdminLoadingRows from './AdminLoadingRows.vue'
import AdminOutcome from './AdminOutcome.vue'
import AdminStatusChip from './AdminStatusChip.vue'

const PAGE = '/admin/events'
const statusLabels = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled' } satisfies Record<EventStatus, string>
const statusTones = { pending: 'waiting', approved: 'positive', rejected: 'closed', cancelled: 'closed' } satisfies Record<EventStatus, string>
const decisionLabels = { approved: 'Approve', rejected: 'Reject', cancelled: 'Cancel event' } satisfies Record<EventDecision, string>
const decisionPast = { approved: 'approved', rejected: 'rejected', cancelled: 'cancelled' } satisfies Record<EventDecision, string>
const emptyText = {
  pending: 'No event requests are waiting for a decision.',
  approved: 'No approved events yet.',
  rejected: 'No rejected requests.',
  cancelled: 'No cancelled events.',
} satisfies Record<EventStatus, string>

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', timeStyle: 'short' })
const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'short' })
const when = (iso: string) => time.format(new Date(iso))
function span(row: EventRow) {
  const start = new Date(row.starts_at)
  const end = new Date(row.ends_at)
  return day.format(start) === day.format(end)
    ? `${time.format(start)} – ${clock.format(end)}`
    : `${time.format(start)} – ${time.format(end)}`
}

function actionsFor(row: EventRow): EventDecision[] {
  return (Object.keys(EVENT_DECISIONS) as EventDecision[]).filter(decision =>
    (EVENT_DECISIONS[decision] as readonly EventStatus[]).includes(row.status))
}

const auth = useAdminAuth()
const events = shallowRef<EventRow[] | null>(null)
const loading = ref(false)
const loadError = ref('')
const initialLoad = computed(() => !events.value && !loadError.value)
const actionError = ref('')
const actionStatus = ref('')
const tab = ref<EventStatus>('pending')
const notes = ref<Record<string, string>>({})
const busy = ref<{ id: string, decision: EventDecision } | null>(null)
const confirmation = ref<InstanceType<typeof AdminConfirm> | null>(null)
const tabGroup = ref<HTMLElement | null>(null)

const request = useAdminPage(auth, PAGE, () => {
  events.value = null
  loading.value = false
  loadError.value = ''
  actionError.value = ''
  actionStatus.value = ''
  notes.value = {}
  busy.value = null
}, load)

const counts = computed(() => {
  const byStatus = Object.fromEntries(EVENT_STATUSES.map(status => [status, 0])) as Record<EventStatus, number>
  for (const row of events.value ?? []) byStatus[row.status]++
  return byStatus
})
const shown = computed(() => (events.value ?? []).filter(row => row.status === tab.value))

async function errorText(signal: AbortSignal, error: unknown, fallback: string) {
  if (await leaveIfLocked(error, PAGE)) {
    if (!signal.aborted) events.value = null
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
    const res = await adminFetch<{ events: EventRow[] }>('/api/admin/mwm/events', { signal })
    if (signal.aborted) return
    events.value = res.events
  } catch (error) {
    if (signal.aborted) return
    const message = await errorText(signal, error, 'Could not load event requests. Refresh and try again.')
    if (!signal.aborted && message) loadError.value = message
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function decide(row: EventRow, decision: EventDecision, event: MouseEvent) {
  const signal = request()
  if (!signal || busy.value || loading.value) return
  const trigger = event.currentTarget as HTMLButtonElement
  const card = trigger.closest('article')
  const note = (notes.value[row.id] ?? '').trim()
  const label = decisionLabels[decision]
  const confirmed = await confirmation.value?.ask(label,
    `${label} “${row.title}” by ${row.org_name}?${note ? ' Your note will be saved with the decision.' : ' No note will be saved.'}`)
  if (!confirmed || signal.aborted) return

  busy.value = { id: row.id, decision }
  actionError.value = ''
  actionStatus.value = ''
  try {
    const res = await adminFetch<{ ok: true, event: EventRow }>('/api/admin/mwm/events/decide', {
      method: 'POST',
      credentials: 'same-origin',
      body: { id: row.id, from: row.status, decision, ...(note ? { note } : {}) },
    })
    if (signal.aborted) return
    events.value = (events.value ?? []).map(item => item.id === res.event.id ? res.event : item)
    delete notes.value[row.id]
    actionStatus.value = `“${row.title}” ${decisionPast[decision]}.`
  } catch (error) {
    if (signal.aborted) return
    if (error instanceof AdminFetchError && error.status === 409) {
      actionError.value = 'Someone else already decided this request. Refreshed.'
      await load()
      return
    }
    const message = await errorText(signal, error, 'Could not save the decision. Try again.')
    if (!signal.aborted && message) actionError.value = `Could not update “${row.title}”: ${message}`
  } finally {
    if (!signal.aborted) {
      busy.value = null
      await nextTick()
      if (!signal.aborted && document.activeElement === document.body) {
        const target = card?.isConnected ? card.querySelector<HTMLButtonElement>('.event-actions button') : null
        ;(target ?? tabGroup.value?.querySelector<HTMLButtonElement>('.a-tab.active'))?.focus()
      }
    }
  }
}
</script>

<template>
  <div class="admin-page">
    <header class="admin-mast">
      <div>
        <h1 class="display">Event requests</h1>
        <p class="admin-count">Community Make with Makey events. Approved events are listed publicly, without contact details.</p>
      </div>
      <div class="admin-actions">
        <button type="button" class="key request-key" :disabled="initialLoad || loading || !!busy" :aria-busy="loading" @click="load">Refresh</button>
      </div>
    </header>

    <p class="visually-hidden" role="status">{{ initialLoad ? 'Loading event requests…' : loading ? 'Refreshing event requests…' : '' }}</p>
    <div v-if="loadError" class="admin-state" data-tone="attention">
      <p role="alert">{{ loadError }}</p>
      <button type="button" class="key key-red" :disabled="loading || !!busy" @click="load">Retry loading event requests</button>
    </div>
    <AdminOutcome :message="actionError" error />
    <AdminOutcome :message="actionStatus" />

    <template v-if="events || initialLoad">
      <div ref="tabGroup" class="tabs" role="group" aria-label="Request status">
        <button
          v-for="status in EVENT_STATUSES"
          :key="status"
          type="button"
          class="a-tab"
          :class="{ active: tab === status }"
          :aria-pressed="tab === status"
          @click="tab = status"
        >
          {{ statusLabels[status] }}
          <span v-if="events" class="tab-count">(<AdminCount :value="counts[status]" :motion-key="`events-${status}`" />)</span>
        </button>
      </div>

      <div v-if="initialLoad" class="a-panel" aria-busy="true">
        <table class="admin-table events-placeholder" aria-hidden="true">
          <AdminLoadingRows :columns="4" :rows="4" />
        </table>
      </div>
      <p v-else-if="!shown.length" class="a-panel a-empty">{{ emptyText[tab] }}</p>
      <div v-else class="event-list">
        <article v-for="row in shown" :key="row.id" class="a-panel event-card" :aria-labelledby="`event-${row.id}`">
          <header class="a-head">
            <h2 :id="`event-${row.id}`" class="a-title">{{ row.title }}</h2>
            <AdminStatusChip :label="statusLabels[row.status]" :tone="statusTones[row.status]" />
            <span class="a-meta">{{ eventTypeLabel(row.event_type) }} · Submitted {{ when(row.created_at) }} IST</span>
          </header>

          <p class="event-text">{{ row.description }}</p>

          <dl class="event-facts">
            <div><dt>When (IST)</dt><dd><time :datetime="row.starts_at">{{ span(row) }}</time></dd></div>
            <div>
              <dt>Where</dt>
              <dd>
                {{ row.venue_name }}<br>{{ row.address }}<br>{{ row.district }}
                <br><a class="admin-text-link" :href="mapsLink(row)" target="_blank" rel="noopener noreferrer">Open in Google Maps<span class="visually-hidden"> (opens in a new tab)</span></a>
              </dd>
            </div>
            <div><dt>Expected attendees</dt><dd>{{ row.expected_attendees.toLocaleString('en-IN') }}</dd></div>
            <div>
              <dt>Organisation</dt>
              <dd>
                <strong>{{ row.org_name }}</strong>
                <a v-if="row.org_website" class="admin-text-link" :href="row.org_website" target="_blank" rel="noopener noreferrer">{{ row.org_website }}</a>
                <p class="event-text">{{ row.org_description }}</p>
              </dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {{ row.contact_name }}
                <br><a class="admin-text-link" :href="`mailto:${row.contact_email}`">{{ row.contact_email }}</a>
                <br><a class="admin-text-link" :href="`tel:${row.contact_phone}`">{{ row.contact_phone }}</a>
              </dd>
            </div>
            <div v-if="row.decided_at">
              <dt>Decision</dt>
              <dd>
                {{ statusLabels[row.status] }} {{ when(row.decided_at) }} IST<template v-if="row.decided_by"> by {{ row.decided_by }}</template>
                <p v-if="row.decision_note" class="event-text">{{ row.decision_note }}</p>
              </dd>
            </div>
          </dl>

          <div v-if="actionsFor(row).length" class="event-decide">
            <label class="admin-field">Note (optional, saved with the decision)
              <textarea v-model="notes[row.id]" class="admin-input" rows="2" :maxlength="EVENT_MAX.note" :disabled="!!busy" />
            </label>
            <div class="admin-actions event-actions">
              <button
                v-for="decision in actionsFor(row)"
                :key="decision"
                type="button"
                class="key request-key"
                :class="{ 'key-red': decision === 'approved' }"
                aria-haspopup="dialog"
                :aria-label="`${decisionLabels[decision]} ${row.title}`"
                :aria-busy="busy?.id === row.id && busy.decision === decision"
                :disabled="!!busy || loading"
                @click="decide(row, decision, $event)"
              >{{ row.status === 'rejected' && decision === 'approved' ? 'Reconsider and approve' : decisionLabels[decision] }}</button>
            </div>
          </div>
        </article>
      </div>
    </template>
    <AdminConfirm ref="confirmation" />
  </div>
</template>

<style scoped>
.tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; border-bottom: 0.0625rem solid var(--pn-ink); }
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
.tab-count { font-weight: 400; }
.events-placeholder { --admin-table-min: 0; }
.event-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.event-card { display: grid; gap: 0.875rem; overflow-wrap: anywhere; }
.event-card .a-head { margin-bottom: 0; }
.event-text { margin: 0; white-space: pre-wrap; line-height: 1.5; }
.event-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 0.875rem 1.25rem;
  margin: 0;
}
.event-facts dt { font-size: 0.8125rem; font-weight: 650; color: var(--pn-label); }
.event-facts dd { margin: 0.25rem 0 0; line-height: 1.5; }
.event-facts dd .event-text { margin-top: 0.375rem; }
.event-facts .admin-text-link { min-height: 2.75rem; }
.event-decide {
  display: grid;
  gap: 0.75rem;
  padding: 0.875rem;
  background: var(--admin-rest);
  border: 0.0625rem solid var(--admin-rule);
}
.event-decide textarea { resize: vertical; }
</style>
