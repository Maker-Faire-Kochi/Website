<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { CHALLENGE_MAX, validateChallenge, validateDeadline, type AdminChallenge, type ChallengeInput } from '~~/shared/mwm/challenge'
import { deadlineInstant, istDay, istInstant, istMidnight, toSprint, type WeekId } from '~~/shared/mwm/schedule'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import { AdminFetchError, adminFetch, leaveIfLocked } from '../composables/useInterestAnalytics'
import AdminConfirm from './AdminConfirm.vue'
import AdminLoadingRows from './AdminLoadingRows.vue'
import AdminOutcome from './AdminOutcome.vue'
import AdminStatusChip from './AdminStatusChip.vue'

const PAGE = '/admin/challenges'
const LIST_CHARS = CHALLENGE_MAX.items * (CHALLENGE_MAX.item + 1)

/** The form as typed: lists are one item per line. */
type Fields = Record<'title' | 'short' | 'reveal' | 'summary' | 'mustHave' | 'stretch' | 'startingPoints' | 'whyHere'
  | 'buildDate' | 'buildEvent' | 'buildWhat', string>
/** `base` and `revision` are the version the typing started from, so a later save by someone else is a conflict. */
interface Draft { revision: number, base: Fields, fields: Fields }
interface SprintSettings { deadline: string, revision: number, updated_at: string | null, updated_by: string | null }

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const fieldsOf = (row: AdminChallenge): Fields => ({
  title: row.title, short: row.short, reveal: row.reveal, summary: row.summary,
  mustHave: row.mustHave.join('\n'), stretch: row.stretch.join('\n'),
  startingPoints: row.startingPoints, whyHere: row.whyHere,
  buildDate: row.buildDate, buildEvent: row.buildEvent, buildWhat: row.buildWhat,
})
const draftOf = (row: AdminChallenge): Draft => ({ revision: row.revision, base: fieldsOf(row), fields: fieldsOf(row) })
const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean)

const auth = useAdminAuth()
const rows = shallowRef<AdminChallenge[] | null>(null)
const drafts = ref<Partial<Record<WeekId, Draft>>>({})
const errors = ref<Partial<Record<WeekId, string[]>>>({})
const conflicts = ref<Partial<Record<WeekId, boolean>>>({})
const sprint = shallowRef<SprintSettings | null>(null)
const deadline = ref({ revision: 0, base: '', value: '' })
const deadlineErrors = ref<string[]>([])
const deadlineConflict = ref(false)
const loading = ref(false)
const loadError = ref('')
const actionStatus = ref('')
const busy = ref<WeekId | 'deadline' | null>(null)
const nowMs = ref(0)
let clockOffset = 0
const confirmation = ref<InstanceType<typeof AdminConfirm> | null>(null)
const initialLoad = computed(() => !rows.value && !loadError.value)

const request = useAdminPage(auth, PAGE, () => {
  rows.value = null
  drafts.value = {}
  errors.value = {}
  conflicts.value = {}
  sprint.value = null
  deadline.value = { revision: 0, base: '', value: '' }
  deadlineErrors.value = []
  deadlineConflict.value = false
  loading.value = false
  loadError.value = ''
  actionStatus.value = ''
  busy.value = null
}, load)

const isDirty = (draft?: Draft) => !!draft && (Object.keys(draft.base) as (keyof Fields)[]).some(key => draft.base[key] !== draft.fields[key])
const deadlineDirty = computed(() => deadline.value.value !== deadline.value.base)
const anyDirty = computed(() => deadlineDirty.value || Object.values(drafts.value).some(isDirty))
const when = (reveal: string) => `${time.format(istInstant(reveal))} IST`
const cards = computed(() => (rows.value ?? []).flatMap((row) => {
  const draft = drafts.value[row.week]
  if (!draft) return []
  const open = !!row.opens && Date.parse(row.opens) <= nowMs.value
  const chip = open ? { label: 'Open', tone: 'positive' }
    : row.opens ? { label: `Sealed · opens ${time.format(new Date(row.opens))} IST`, tone: 'closed' } : { label: 'Not scheduled', tone: 'closed' }
  return [{ row, draft, open, chip, dirty: isDirty(draft) }]
}))

async function load() {
  const signal = request()
  if (!signal || loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const res = await adminFetch<{ now: string, challenges: AdminChallenge[], sprint: SprintSettings }>('/api/admin/mwm/challenges', { signal })
    if (signal.aborted) return
    clockOffset = Date.parse(res.now) - Date.now()
    nowMs.value = Date.parse(res.now)
    rows.value = res.challenges
    sprint.value = res.sprint
    if (!deadlineDirty.value) deadline.value = { revision: res.sprint.revision, base: res.sprint.deadline, value: res.sprint.deadline }
    // Anything still being typed stays; every other week shows what was just loaded.
    for (const row of res.challenges) if (!isDirty(drafts.value[row.week])) drafts.value[row.week] = draftOf(row)
  } catch (error) {
    if (signal.aborted) return
    if (await leaveIfLocked(error, PAGE)) return
    if (!signal.aborted) {
      loadError.value = error instanceof AdminFetchError && error.status ? error.message : 'Could not load the challenges. Refresh and try again.'
    }
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function discard(week: WeekId) {
  const confirmed = await confirmation.value?.ask('Discard changes', `Discard your unsaved changes to Week ${week} and show the saved version?`)
  if (!confirmed) return
  const signal = request()
  if (!signal) return
  delete errors.value[week]
  const row = rows.value?.find(item => item.week === week)
  if (row) drafts.value[week] = draftOf(row)
  if (conflicts.value[week]) {
    delete conflicts.value[week]
    await load()
  }
}

/** The saved schedule, in the shape the shared rules check against. */
function savedSprint() {
  return toSprint({
    weeks: rows.value!.map(({ week: id, title, short, opens }) => ({ id, title, short, opens, build: null })),
    deadline: deadlineInstant(sprint.value!.deadline).toISOString(),
  })
}
const serverNow = () => new Date(Date.now() + clockOffset)

async function discardDeadline() {
  const confirmed = await confirmation.value?.ask('Discard changes', 'Discard your unsaved final deadline and show the saved one?')
  if (!confirmed || !request() || !sprint.value) return
  deadlineErrors.value = []
  deadline.value = { revision: sprint.value.revision, base: sprint.value.deadline, value: sprint.value.deadline }
  if (deadlineConflict.value) {
    deadlineConflict.value = false
    await load()
  }
}

async function saveDeadline() {
  const signal = request()
  if (!signal || busy.value !== null || loading.value || !rows.value || !sprint.value) return
  const body = { deadline: deadline.value.value, revision: deadline.value.revision }
  actionStatus.value = ''
  deadlineErrors.value = []
  const check = validateDeadline(body, savedSprint(), serverNow())
  if (!check.ok) {
    deadlineErrors.value = check.errors
    return
  }
  const confirmed = await confirmation.value?.ask('Save final deadline',
    `Submissions for every week will close at 23:59 IST on ${istDay(istMidnight(body.deadline))}. The deadline is public.`)
  if (!confirmed || signal.aborted) return

  busy.value = 'deadline'
  try {
    await adminFetch<{ ok: true }>('/api/admin/mwm/challenges/deadline', { method: 'POST', credentials: 'same-origin', body, signal })
    if (signal.aborted) return
    sprint.value = { ...sprint.value, deadline: body.deadline, revision: body.revision + 1 }
    deadline.value = { revision: body.revision + 1, base: body.deadline, value: body.deadline }
    await load()
    if (!signal.aborted) actionStatus.value = 'Final deadline saved.'
  } catch (error) {
    if (signal.aborted || await leaveIfLocked(error, PAGE) || signal.aborted) return
    if (error instanceof AdminFetchError && error.status === 409) {
      deadlineConflict.value = true
      deadlineErrors.value = ['Someone else changed the schedule since you opened it. Nothing was saved. Refresh to load the saved deadline.']
    } else {
      deadlineErrors.value = [error instanceof AdminFetchError && error.status ? error.message : 'Could not save. Check your connection and try again.']
    }
  } finally {
    if (!signal.aborted) {
      busy.value = null
      await nextTick()
      if (!signal.aborted && document.activeElement === document.body) document.getElementById('sprint-deadline')?.focus()
    }
  }
}

async function save(row: AdminChallenge, draft: Draft, open: boolean, event: MouseEvent) {
  const signal = request()
  if (!signal || busy.value !== null || loading.value || !rows.value || !sprint.value) return
  const { week } = row
  const trigger = event.currentTarget as HTMLButtonElement
  const { mustHave, stretch, ...text } = draft.fields
  const body: ChallengeInput = { week, revision: draft.revision, ...text, mustHave: lines(mustHave), stretch: lines(stretch) }
  actionStatus.value = ''
  delete errors.value[week]
  const check = validateChallenge(body, savedSprint(), serverNow())
  if (!check.ok) {
    errors.value[week] = check.errors
    return
  }

  const confirmed = await confirmation.value?.ask(`Save Week ${week}`, open
    ? 'This week is open, so everyone will see your changes within a minute or so.'
    : body.reveal
      ? `Everything here stays private until ${when(body.reveal)}. Then the brief and any build day go public.`
      : 'This week has no reveal time, so it stays private until you set one.')
  if (!confirmed || signal.aborted) return

  busy.value = week
  try {
    await adminFetch<{ ok: true }>('/api/admin/mwm/challenges', { method: 'POST', credentials: 'same-origin', body, signal })
    if (signal.aborted) return
    delete conflicts.value[week]
    delete drafts.value[week]
    // Show the saved values until the reload brings the new revision.
    rows.value = rows.value!.map(item => item.week === week
      ? { ...item, ...body, revision: body.revision + 1, opens: body.reveal ? istInstant(body.reveal).toISOString() : null } : item)
    drafts.value[week] = draftOf(rows.value.find(item => item.week === week)!)
    await load()
    if (!signal.aborted) actionStatus.value = `Week ${week} saved.`
  } catch (error) {
    if (signal.aborted || await leaveIfLocked(error, PAGE) || signal.aborted) return
    if (error instanceof AdminFetchError && error.status === 409) {
      conflicts.value[week] = true
      errors.value[week] = ['Someone else changed the schedule or this challenge since you opened it. Nothing was saved. Your text is still here: copy what you need, then load the saved version.']
    } else {
      errors.value[week] = [error instanceof AdminFetchError && error.status ? error.message : 'Could not save. Check your connection and try again.']
    }
  } finally {
    if (!signal.aborted) {
      busy.value = null
      await nextTick()
      if (!signal.aborted && document.activeElement === document.body && trigger.isConnected) {
        trigger.closest('article')?.querySelector<HTMLElement>('.challenge-head')?.focus()
      }
    }
  }
}

let clock: ReturnType<typeof setInterval> | undefined
const warn = (event: BeforeUnloadEvent) => { if (anyDirty.value) event.preventDefault() }
onMounted(() => {
  clock = setInterval(() => { if (nowMs.value) nowMs.value = Date.now() + clockOffset }, 30_000)
  window.addEventListener('beforeunload', warn)
})
onBeforeUnmount(() => {
  clearInterval(clock)
  window.removeEventListener('beforeunload', warn)
})
onBeforeRouteLeave(async (to) => {
  // The lock sends signed-out and removed organizers to the login; never hold them on a page with sealed briefs.
  if (!anyDirty.value || to.path.startsWith('/admin/login')) return
  return await confirmation.value?.ask('Leave without saving', 'You have unsaved challenge changes. Leaving discards them.') ?? true
})
</script>

<template>
  <div class="admin-page">
    <header class="admin-mast">
      <div>
        <h1 class="display">Challenges</h1>
        <p class="admin-count">The weekly Make with Makey challenges, only visible to organizers here. Until a week opens at its reveal time, the public sees only “To be revealed”.</p>
      </div>
      <div class="admin-actions">
        <button type="button" class="key request-key" :disabled="initialLoad || loading || busy !== null" :aria-busy="loading" @click="load">Refresh</button>
      </div>
    </header>

    <p class="visually-hidden" role="status">{{ initialLoad ? 'Loading challenges…' : loading ? 'Refreshing challenges…' : '' }}</p>
    <div v-if="loadError" class="admin-state" data-tone="attention">
      <p role="alert">{{ loadError }}</p>
      <button type="button" class="key key-red" :disabled="loading || busy !== null" @click="load">Retry loading challenges</button>
    </div>
    <AdminOutcome :message="actionStatus" />

    <div v-if="initialLoad" class="a-panel" aria-busy="true">
      <table class="admin-table challenges-placeholder" aria-hidden="true">
        <AdminLoadingRows :columns="3" :rows="5" />
      </table>
    </div>
    <div v-else class="challenge-list">
      <section v-if="sprint" class="a-panel challenge-card" aria-labelledby="sprint-deadline">
        <header class="a-head">
          <h2 id="sprint-deadline" class="a-title" tabindex="-1">Final deadline</h2>
          <span class="a-meta">
            <template v-if="sprint.updated_at">Last edited {{ time.format(new Date(sprint.updated_at)) }} IST<template v-if="sprint.updated_by"> by {{ sprint.updated_by }}</template></template>
            <template v-else>Not edited yet</template>
          </span>
        </header>
        <div class="challenge-basics">
          <label class="admin-field">Last day to submit
            <input v-model="deadline.value" class="admin-input" type="date" :disabled="busy === 'deadline'" aria-describedby="deadline-note">
          </label>
        </div>
        <p id="deadline-note" class="challenge-note">Submissions for every week close at 23:59 IST on this day. The deadline is public.</p>
        <div v-if="deadlineErrors.length" class="admin-state" data-tone="attention" role="alert">
          <p v-for="message in deadlineErrors" :key="message">{{ message }}</p>
        </div>
        <div class="admin-actions">
          <button v-if="!deadlineConflict" type="button" class="key key-red request-key" aria-haspopup="dialog" :aria-busy="busy === 'deadline'"
            :disabled="!deadlineDirty || busy !== null || loading" @click="saveDeadline">Save deadline</button>
          <button v-if="deadlineDirty || deadlineConflict" type="button" class="key" aria-haspopup="dialog" :disabled="busy !== null || loading" @click="discardDeadline">
            {{ deadlineConflict ? 'Refresh the deadline' : 'Discard changes' }}
          </button>
          <span v-if="deadlineDirty" class="challenge-note">Unsaved changes</span>
        </div>
      </section>
      <article v-for="{ row, draft, open, chip, dirty } in cards" :key="row.week" class="a-panel challenge-card" :aria-labelledby="`challenge-${row.week}`">
        <header class="a-head challenge-head" tabindex="-1">
          <h2 :id="`challenge-${row.week}`" class="a-title">Week {{ row.week }} · {{ row.title || 'No title yet' }}</h2>
          <AdminStatusChip :label="chip.label" :tone="chip.tone" />
          <AdminStatusChip v-if="!row.summary" label="No brief written" tone="waiting" />
          <span class="a-meta">
            <template v-if="row.updated_at">Last edited {{ time.format(new Date(row.updated_at)) }} IST<template v-if="row.updated_by"> by {{ row.updated_by }}</template></template>
            <template v-else>Not edited yet</template>
          </span>
        </header>

        <fieldset class="challenge-fields" :disabled="busy === row.week">
          <legend class="visually-hidden">Week {{ row.week }} details</legend>
          <div class="challenge-basics">
            <label class="admin-field">Title
              <input v-model="draft.fields.title" class="admin-input" type="text" :maxlength="CHALLENGE_MAX.title">
            </label>
            <label class="admin-field">Short name
              <input v-model="draft.fields.short" class="admin-input" type="text" :maxlength="CHALLENGE_MAX.short">
            </label>
            <label class="admin-field">Reveal date and time (IST)
              <input v-model="draft.fields.reveal" class="admin-input" type="datetime-local" :disabled="open" :aria-describedby="`challenge-note-${row.week}`">
            </label>
          </div>
          <p :id="`challenge-note-${row.week}`" class="challenge-note">
            <template v-if="open">This week has opened, so its reveal time is fixed. </template>
            <template v-else>Leave the reveal time empty to keep this week unscheduled. </template>
            The passport pictures on the landing page are drawings, so a new title or date does not change them.
          </p>
          <label class="admin-field">Summary
            <textarea v-model="draft.fields.summary" class="admin-input" rows="4" :maxlength="CHALLENGE_MAX.text" />
          </label>
          <div class="challenge-lists">
            <label class="admin-field">Must have (one per line)
              <textarea v-model="draft.fields.mustHave" class="admin-input" rows="7" :maxlength="LIST_CHARS" />
            </label>
            <label class="admin-field">Stretch (one per line, optional)
              <textarea v-model="draft.fields.stretch" class="admin-input" rows="7" :maxlength="LIST_CHARS" />
            </label>
            <label class="admin-field">Starting points
              <textarea v-model="draft.fields.startingPoints" class="admin-input" rows="4" :maxlength="CHALLENGE_MAX.text" />
            </label>
            <label class="admin-field">Why it matters here
              <textarea v-model="draft.fields.whyHere" class="admin-input" rows="4" :maxlength="CHALLENGE_MAX.text" />
            </label>
          </div>
          <fieldset class="challenge-build" :aria-describedby="`build-note-${row.week}`">
            <legend>Build day (optional)</legend>
            <p :id="`build-note-${row.week}`" class="challenge-note">Fill in all three or none. {{ open ? 'This week is open, so its build day is public.' : 'It goes public when the week opens.' }}</p>
            <div class="challenge-basics">
              <label class="admin-field">Build day date
                <input v-model="draft.fields.buildDate" class="admin-input" type="date">
              </label>
              <label class="admin-field">Event name
                <input v-model="draft.fields.buildEvent" class="admin-input" type="text" :maxlength="CHALLENGE_MAX.buildEvent">
              </label>
            </div>
            <label class="admin-field">What happens
              <textarea v-model="draft.fields.buildWhat" class="admin-input" rows="2" :maxlength="CHALLENGE_MAX.buildWhat" />
            </label>
          </fieldset>
        </fieldset>

        <div v-if="errors[row.week]" class="admin-state" data-tone="attention" role="alert">
          <p v-for="message in errors[row.week]" :key="message">{{ message }}</p>
        </div>
        <div class="admin-actions">
          <button v-if="!conflicts[row.week]" type="button" class="key key-red request-key" aria-haspopup="dialog" :aria-busy="busy === row.week"
            :disabled="!dirty || busy !== null || loading" @click="save(row, draft, open, $event)">Save Week {{ row.week }}</button>
          <button v-if="dirty || conflicts[row.week]" type="button" class="key" aria-haspopup="dialog" :disabled="busy !== null || loading" @click="discard(row.week)">
            {{ conflicts[row.week] ? 'Refresh this week' : 'Discard changes' }}
          </button>
          <span v-if="dirty" class="challenge-note">Unsaved changes</span>
        </div>
      </article>
    </div>
    <AdminConfirm ref="confirmation" />
  </div>
</template>

<style scoped>
.challenges-placeholder { --admin-table-min: 0; }
.challenge-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.challenge-card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; overflow-wrap: anywhere; }
.challenge-card .a-head { margin-bottom: 0; }
.challenge-fields, .challenge-build { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.challenge-build { padding: 0.875rem; border: 0.0625rem solid var(--admin-rule); }
.challenge-build legend { padding: 0 0.375rem; font-size: 0.875rem; font-weight: 600; }
.challenge-basics, .challenge-lists { display: grid; gap: 0.875rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }
.challenge-lists { grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
.challenge-fields .admin-input { width: 100%; min-width: 0; }
.challenge-fields textarea { resize: vertical; line-height: 1.5; }
.challenge-note { margin: 0; color: var(--pn-label); font-size: 0.8125rem; line-height: 1.5; }
</style>
