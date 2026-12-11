import type { EntryStatus, MwmAdminData, RejectReason, RepoCheck } from '~~/shared/mwm/types'
import { adminFetch } from './useInterestAnalytics'

export type MwmAdminEntry = MwmAdminData['entries'][number]
export type ReviewDecision = Exclude<EntryStatus, 'pending_review'>
export type MwmExportKind = 'entries' | 'participants'

const participantColumns = [
  'id', 'email', 'name', 'handle', 'passport_number', 'city', 'district', 'buildathon', 'github_username',
  'designation', 'designation_other', 'organisation', 'phone', 'under18', 'guardian_consent',
  'public_listing_consent', 'map_count_consent', 'feature_consent', 'disqualified', 'created_at', 'updated_at',
] as const satisfies readonly (keyof MwmAdminData['participants'][number])[]

export function fetchMwmData(signal?: AbortSignal) {
  return adminFetch<MwmAdminData>('/api/admin/mwm/data', { cache: 'no-store', signal })
}

function participantCsv(participants: MwmAdminData['participants']) {
  const rows = participants.map(person => participantColumns.map(column => {
    const value = String(person[column] ?? '')
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
    return `"${safe.replace(/"/g, '""')}"`
  }).join(','))
  return new Blob([[participantColumns.join(','), ...rows, ''].join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

export function decideMwmEntry(body: {
  id: string, revision: number, decision: ReviewDecision, reason?: RejectReason, note: string, override_repo_check?: boolean
}) {
  return adminFetch<{ ok: true, revision: number, repoCheck: RepoCheck | null }>('/api/admin/mwm/decide', {
    method: 'POST', credentials: 'same-origin', body,
  })
}

export function supersedeMwmFinding(id: string) {
  return adminFetch<{ ok: true }>(`/api/admin/mwm/finding/${encodeURIComponent(id)}/supersede`, {
    method: 'POST', credentials: 'same-origin',
  })
}

export async function fetchMwmVideo(id: string, signal?: AbortSignal): Promise<string> {
  const { url } = await adminFetch<{ url: string }>('/api/admin/mwm/video', { query: { id }, cache: 'no-store', signal })
  return url
}

/** Private passport photo for organizers, as a local object URL (revoked when the next one loads). Never exported. */
let lastPhotoUrl = ''
export async function fetchMwmPhoto(participant: string, signal?: AbortSignal): Promise<string> {
  const blob = await adminFetch<Blob>('/api/admin/mwm/photo', { query: { participant }, cache: 'no-store', responseType: 'blob', signal })
  if (lastPhotoUrl) URL.revokeObjectURL(lastPhotoUrl)
  lastPhotoUrl = URL.createObjectURL(blob)
  return lastPhotoUrl
}

export function removeMwmPhoto(participant: string) {
  return adminFetch<{ ok: true }>('/api/admin/mwm/photo/remove', {
    method: 'POST', credentials: 'same-origin', body: { participant },
  })
}

export async function downloadMwmCsv(kind: MwmExportKind, signal: AbortSignal) {
  const blob = kind === 'participants' ? participantCsv((await fetchMwmData(signal)).participants)
    : await adminFetch<Blob>('/api/admin/mwm/export', { query: { kind }, responseType: 'blob', cache: 'no-store', signal })
  if (signal.aborted) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mwm-${kind}.csv`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
