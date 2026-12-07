<script setup lang="ts">
import { computed, ref } from 'vue'
import { adminFetch, leaveIfLocked } from '../composables/useInterestAnalytics'
import { useAdminAuth } from '../composables/useAdminAuth'
import { useAdminPage } from '../composables/useAdminPage'
import type { AdminUserRow } from '~~/shared/admin/types'

const users = ref<AdminUserRow[]>([])
const canEdit = ref(false)
const loading = ref(false)
const error = ref('')
const notice = ref('')
const busy = ref<string | null>(null)
const loaded = ref(false)
const request = useAdminPage(useAdminAuth(), '/admin/organizers', () => {
  users.value = []
  canEdit.value = false
  loaded.value = false
  loading.value = false
  error.value = ''
  notice.value = ''
  busy.value = null
}, load)

const pending = computed(() => users.value.filter((u) => !u.organizer).length)
const organizers = computed(() => users.value.filter((u) => u.organizer).length)
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '')

async function load() {
  const signal = request()
  if (!signal) return
  loading.value = true
  error.value = ''
  try {
    const res = await adminFetch<{ canEdit: boolean, users: AdminUserRow[] }>('/api/admin/organizers')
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

async function decide(u: AdminUserRow, organizer: boolean) {
  const signal = request()
  if (!signal || !canEdit.value) return
  busy.value = u.clerk_user_id
  notice.value = ''
  try {
    await adminFetch('/api/admin/organizers/decide', {
      method: 'POST',
      body: { clerk_user_id: u.clerk_user_id, organizer },
    })
    if (!signal.aborted) await load()
  } catch (e: unknown) {
    if (signal.aborted || await leaveIfLocked(e, '/admin/organizers')) return
    if (!signal.aborted) notice.value = `Could not update ${u.email}: ${(e as Error).message}`
  } finally {
    if (!signal.aborted) busy.value = null
  }
}
</script>

<template>
  <div class="panel">
    <header class="dash-head">
      <div>
        <p class="eyebrow">Sht 02 &middot; Access</p>
        <h1 class="dash-title">Organizers</h1>
        <p class="signed-in">
          {{ canEdit ? 'You are the owner: you approve who gets in.' : 'Only the owner can approve or remove organizers.' }}
        </p>
      </div>
      <div class="dash-actions">
        <button type="button" class="key" :disabled="loading" @click="load">Refresh</button>
      </div>
    </header>

    <div v-if="loading && !loaded" class="state" role="status">
      <span class="state-bar" aria-hidden="true" />
      Loading accounts
    </div>
    <p v-else-if="error" class="state err" role="alert">{{ error }}</p>

    <template v-else-if="loaded">
      <p v-if="notice" class="state err notice" role="alert">{{ notice }}</p>
      <p class="count-line">{{ organizers }} organizers &middot; {{ pending }} waiting</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Email</th><th>Name</th><th>Requested</th><th>Organizer</th><th>Decided</th><th v-if="canEdit"><span class="visually-hidden">Action</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.clerk_user_id" :class="{ waiting: !u.organizer }">
              <td><a :href="`mailto:${u.email}`">{{ u.email }}</a></td>
              <td>{{ u.name }}</td>
              <td class="mono">{{ when(u.requested_at) }}</td>
              <td>{{ u.owner ? 'Yes · owner' : u.organizer ? 'Yes' : 'No' }}</td>
              <td class="mono">{{ u.decided_by ? `${when(u.decided_at)} · ${u.decided_by}` : '' }}</td>
              <td v-if="canEdit" class="nowrap">
                <template v-if="!u.owner">
                  <button
                    v-if="!u.organizer"
                    type="button"
                    class="key key-red key-sm"
                    :disabled="busy === u.clerk_user_id"
                    @click="decide(u, true)"
                  >Make organizer</button>
                  <button
                    v-else
                    type="button"
                    class="key key-sm"
                    :disabled="busy === u.clerk_user_id"
                    @click="decide(u, false)"
                  >Remove</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!users.length" class="empty">Nobody has signed in yet.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Mirrors AdminMwm.vue's tokens and conventions. */
.panel { max-width: 90rem; margin: 0 auto; font-family: var(--font-readout); }
.dash-head {
  display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
  gap: 1.5rem; padding-bottom: 1.5rem; margin-bottom: 1.5rem; border-bottom: 2px solid var(--pn-ink);
}
.eyebrow { margin: 0 0 0.5rem; font-size: 0.72rem; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--pn-label); }
.dash-title {
  margin: 0; font-family: var(--font-panel); font-weight: 400; font-size: clamp(2.5rem, 6vw, 4.5rem);
  line-height: var(--lh-display); text-transform: uppercase; color: var(--pn-ink);
}
.signed-in { margin: 0.9rem 0 0; font-size: 0.78rem; color: var(--pn-label); }
.dash-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.dash-actions .key { min-height: 42px; padding: 0.8rem 1rem 0.7rem; font-size: 0.75rem; }
.state { position: relative; margin: 2rem 0; padding-top: 1rem; font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--pn-label); }
.state-bar {
  position: absolute; top: 0; left: 0; width: 100%; height: 3px;
  background: linear-gradient(90deg, transparent, var(--color-cyan), transparent);
  background-size: 40% 100%; background-repeat: no-repeat; animation: scan 1.1s linear infinite;
}
@keyframes scan { from { background-position: -40% 0; } to { background-position: 140% 0; } }
.state.err { color: var(--color-red-cta); }
.notice { margin: 0 0 1rem; padding-top: 0; text-transform: none; letter-spacing: 0; }
.count-line { margin: 0 0 0.75rem; font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--pn-label); }
.table-wrap {
  background: var(--pn-enamel); border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.08); overflow: auto;
}
table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
th, td { text-align: left; padding: 0.7rem 0.85rem; border-bottom: 1px solid rgba(34, 34, 34, 0.12); vertical-align: middle; }
th {
  font-size: 0.66rem; font-weight: 500; letter-spacing: 0.08em;
  text-transform: uppercase; color: var(--pn-label); background: var(--pn-enamel); border-bottom: 1px solid var(--pn-ink);
}
/* Waiting for approval: the red rule marks the rows that need a decision. */
tr.waiting td:first-child { box-shadow: inset 3px 0 0 var(--color-red-cta); }
.mono { white-space: nowrap; color: var(--pn-label); }
.nowrap { white-space: nowrap; }
.key-sm { min-height: 32px; padding: 0.4rem 0.7rem 0.35rem; font-size: 0.68rem; }
.empty { padding: 1rem; color: var(--pn-label); margin: 0; }
a { color: var(--color-red-cta); }
@media (prefers-reduced-motion: reduce) {
  .state-bar { animation: none; }
}
</style>
