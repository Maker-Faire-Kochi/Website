<script setup lang="ts">
import { computed, ref } from 'vue'
import { adminFetch, leaveIfLocked } from '../composables/useInterestAnalytics'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import type { AdminUserRow } from '~~/shared/admin/types'
import AdminConfirm from './AdminConfirm.vue'
import AdminCount from './AdminCount.vue'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'
import AdminLoadingRows from './AdminLoadingRows.vue'
import AdminOutcome from './AdminOutcome.vue'
import AdminStatusChip from './AdminStatusChip.vue'

const users = ref<AdminUserRow[]>([])
const canEdit = ref(false)
const loading = ref(false)
const error = ref('')
const notice = ref('')
const actionError = ref('')
const busy = ref<{ userId: string, organizer: boolean } | null>(null)
const loaded = ref(false)
const initialLoad = computed(() => !loaded.value && !error.value)
const search = ref('')
const filter = ref('')
const statusFilter = ref<HTMLSelectElement | null>(null)
const confirmation = ref<InstanceType<typeof AdminConfirm> | null>(null)
const request = useAdminPage(useAdminAuth(), '/admin/organizers', () => {
  users.value = []
  canEdit.value = false
  loaded.value = false
  loading.value = false
  error.value = ''
  notice.value = ''
  actionError.value = ''
  busy.value = null
  search.value = ''
  filter.value = ''
}, load)

const pending = computed(() => users.value.filter((u) => accessState(u) === 'pending').length)
const organizers = computed(() => users.value.filter((u) => u.organizer).length)
const filtered = computed(() => {
  const query = search.value.trim().toLowerCase()
  return users.value.filter(u =>
    (!filter.value || accessState(u) === filter.value)
    && (!query || u.email.toLowerCase().includes(query) || u.name?.toLowerCase().includes(query)),
  )
})
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—')
const accessLabels = { organizer: 'Organizer', removed: 'No access', pending: 'Pending approval' } as const
const accessTones = { organizer: 'positive', removed: 'closed', pending: 'waiting' } as const

function accessState(user: AdminUserRow): keyof typeof accessLabels {
  if (user.organizer) return 'organizer'
  return user.decided_at ? 'removed' : 'pending'
}

function clearFilters() {
  search.value = ''
  filter.value = ''
}

async function load() {
  const signal = request()
  if (!signal || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await adminFetch<{ canEdit: boolean, users: AdminUserRow[] }>('/api/admin/organizers', { signal })
    if (signal.aborted) return
    users.value = res.users
    canEdit.value = res.canEdit
    loaded.value = true
  } catch (e: unknown) {
    if (signal.aborted || await leaveIfLocked(e, '/admin/organizers')) return
    if (!signal.aborted) error.value = e instanceof Error ? e.message : 'Failed to load'
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function decide(u: AdminUserRow, organizer: boolean, event: MouseEvent) {
  const signal = request()
  if (!signal || !canEdit.value || busy.value || loading.value || error.value) return
  const trigger = event.currentTarget as HTMLButtonElement
  const cell = trigger.closest('td')
  const denying = !organizer && accessState(u) === 'pending'
  if (!organizer) {
    const confirmed = await (denying
      ? confirmation.value?.ask('Deny request', `Deny the access request from ${u.email}? You can still approve them later.`)
      : confirmation.value?.ask('Remove access',
          `Remove organizer access for ${u.email}? They will no longer be able to open the admin dashboard.`))
    if (!confirmed || signal.aborted) return
  }
  busy.value = { userId: u.clerk_user_id, organizer }
  notice.value = ''
  actionError.value = ''
  try {
    await adminFetch('/api/admin/organizers/decide', {
      method: 'POST',
      body: { clerk_user_id: u.clerk_user_id, organizer },
    })
    if (!signal.aborted) {
      notice.value = organizer ? `Organizer access granted to ${u.email}.`
        : denying ? `Request from ${u.email} denied.` : `Organizer access removed for ${u.email}.`
      await load()
    }
  } catch (e: unknown) {
    if (signal.aborted || await leaveIfLocked(e, '/admin/organizers')) return
    if (!signal.aborted) actionError.value = `Could not update ${u.email}: ${(e as Error).message}`
  } finally {
    if (!signal.aborted) {
      busy.value = null
      await nextTick()
      if (!signal.aborted && document.activeElement === document.body) {
        const nextAction = cell?.isConnected ? cell.querySelector('button') : null
        const target = nextAction ?? statusFilter.value
        target?.focus()
      }
    }
  }
}
</script>

<template>
  <div class="admin-page">
    <header class="admin-mast">
      <div>
        <h1 class="display">Organizers</h1>
        <div v-if="loaded || initialLoad" class="admin-load-stack admin-mast-counts" :aria-busy="initialLoad">
          <span :inert="initialLoad"><strong><AdminCount v-if="loaded" :value="organizers" motion-key="with-access" /></strong> with access
            · <strong><AdminCount v-if="loaded" :value="pending" motion-key="pending-approval" /></strong> pending approval</span>
          <AdminLoadingOverlay :loading="initialLoad">
            <span class="admin-count-placeholder"><LoadingSkeleton :width="6" /><LoadingSkeleton :width="7" /></span>
          </AdminLoadingOverlay>
        </div>
        <p v-if="loaded || initialLoad" class="admin-count">
          <LoadingSkeleton v-if="initialLoad" :width="18" :height="1.3125" />
          <template v-else>{{ canEdit ? 'Approve or deny access requests, or remove organizer access.' : 'Only the site owner can approve or remove organizers.' }}</template>
        </p>
      </div>
      <div class="admin-actions">
        <button type="button" class="key request-key" :disabled="initialLoad || loading || !!busy" :aria-busy="loading" @click="load">Refresh</button>
      </div>
    </header>

    <p class="visually-hidden" role="status">{{ initialLoad ? 'Loading organizer accounts…' : loading ? 'Refreshing accounts…' : '' }}</p>
    <div v-if="error" class="admin-state" data-tone="attention">
      <p role="alert">{{ error }}</p>
      <button type="button" class="key key-red" :disabled="loading || !!busy" @click="load">Retry loading accounts</button>
    </div>
    <AdminOutcome :message="actionError" error />
    <AdminOutcome :message="notice" />

    <div v-if="loaded || initialLoad" class="organizer-results" :aria-busy="initialLoad">
      <div class="admin-filters" role="group" aria-label="Filter accounts">
        <label class="admin-field">Search
          <input v-model="search" class="admin-input" type="search" placeholder="Name or email" />
        </label>
        <label class="admin-field">Access
          <select ref="statusFilter" v-model="filter" class="admin-input">
            <option value="">All accounts</option>
            <option value="pending">Pending approval</option>
            <option value="organizer">Has access</option>
            <option value="removed">No access</option>
          </select>
        </label>
      </div>
      <LoadingSkeleton v-if="initialLoad" :width="8" />
      <p v-else class="admin-count" role="status">{{ filtered.length }} of {{ users.length }} accounts</p>
      <p v-if="initialLoad || filtered.length" class="admin-count admin-table-hint">Scroll the table to see all columns.</p>
      <div v-if="initialLoad || filtered.length" class="admin-table-wrap" :aria-busy="initialLoad" role="region" aria-label="Organizer accounts table" :tabindex="initialLoad ? undefined : 0">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">Account</th><th scope="col">Access</th><th v-if="canEdit" scope="col">Action</th>
              <th scope="col">Requested</th><th scope="col">Decision recorded</th>
            </tr>
          </thead>
          <Transition name="admin-table-load">
            <AdminLoadingRows v-if="initialLoad" :columns="4" />
          </Transition>
          <AdminMotion v-if="!initialLoad" as="tbody" motion-key="organizer-rows">
            <tr v-for="u in filtered" :key="u.clerk_user_id">
              <th scope="row">
                <span v-if="u.name" class="account-name">{{ u.name }}</span>
                <a :href="`mailto:${u.email}`">{{ u.email }}</a>
              </th>
              <td>
                <AdminStatusChip :label="u.owner ? 'Owner' : accessLabels[accessState(u)]" :tone="accessTones[accessState(u)]" />
              </td>
              <td v-if="canEdit">
                <template v-if="!u.owner">
                  <span class="organizer-actions">
                    <button
                      v-if="!u.organizer"
                      type="button"
                      class="key key-red request-key"
                      :aria-busy="busy?.userId === u.clerk_user_id && busy.organizer"
                      :aria-label="`Approve organizer access for ${u.email}`"
                      :disabled="!!busy || loading || !!error"
                      @click="decide(u, true, $event)"
                    >Approve access</button>
                    <button
                      v-if="accessState(u) !== 'removed'"
                      type="button"
                      class="key request-key"
                      :aria-busy="busy?.userId === u.clerk_user_id && !busy.organizer"
                      :aria-label="u.organizer ? `Remove organizer access for ${u.email}` : `Deny the access request from ${u.email}`"
                      aria-haspopup="dialog"
                      :disabled="!!busy || loading || !!error"
                      @click="decide(u, false, $event)"
                    >{{ u.organizer ? 'Remove access' : 'Deny' }}</button>
                  </span>
                </template>
                <span v-else>—</span>
              </td>
              <td>{{ when(u.requested_at) }}</td>
              <td>{{ u.decided_by ? `${when(u.decided_at)} · ${u.decided_by}` : '—' }}</td>
            </tr>
          </AdminMotion>
        </table>
      </div>
      <div v-else class="admin-state admin-table-empty">
        <p>{{ users.length ? 'No accounts match your search and filters.' : 'No organizer accounts or access requests yet.' }}</p>
        <button v-if="users.length" type="button" class="key" @click="clearFilters">Clear filters</button>
      </div>
    </div>
    <AdminConfirm ref="confirmation" />
  </div>
</template>

<style scoped>
.organizer-results { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.admin-table th[scope="row"] { min-width: 9rem; width: 30%; }
.admin-table th[scope="row"] a { font-weight: 400; }
.account-name { display: block; }
.organizer-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
</style>
