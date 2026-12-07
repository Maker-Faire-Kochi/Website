import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { FINAL_DEADLINE, HARDWARE_CHECKLIST, WEEKS, type WeekId } from '~~/shared/mwm/schedule'
import type { BuildType, EntryChecklist, EntryCreateInput, HardwareCheck, HardwareChecklistId } from '~~/shared/mwm/types'
import { validateEntry } from '~~/shared/mwm/validate'
import { errorList, errorStatus } from './errors'
import { useMwmAccount, type MwmEntry } from './useMwmAccount'
import { setMwmMood } from './useMwmMood'
import { useProofUpload } from './useProofUpload'

const emptyEntry = (entry?: MwmEntry, checklist: EntryChecklist = []) => ({
  week: (entry?.week ?? null) as WeekId | null,
  build_type: (entry?.build_type ?? '') as BuildType | '',
  team_name: entry?.team_name ?? '',
  project_title: entry?.project_title ?? '',
  summary: entry?.summary ?? '',
  repo_url: entry?.repo_url ?? '',
  demo_url: entry?.demo_url ?? '',
  video_url: entry?.video_url ?? '',
  ai_used: entry?.ai_used === 1,
  ai_disclosure: entry?.ai_disclosure ?? '',
  checklist: checklist.filter(item => typeof item === 'string'),
  feature_consent: entry?.feature_consent === 1,
  public_listing_consent: entry?.public_listing_consent === 1,
  website: '',
})

function hardwareFields(checklist: EntryChecklist = []) {
  return Object.fromEntries(HARDWARE_CHECKLIST.map(({ id }) => {
    const item = checklist.find((item): item is HardwareCheck => typeof item !== 'string' && item.id === id)
    return [id, { state: item?.state ?? '', reason: item?.reason ?? '' }]
  })) as Record<HardwareChecklistId, { state: HardwareCheck['state'] | '', reason: string }>
}

export function useSubmitForm() {
  const { account, openWeeks, refresh } = useMwmAccount()
  const form = reactive(emptyEntry())
  const hardware = reactive(hardwareFields())
  const hasHardware = computed(() => form.build_type === 'hardware' || form.build_type === 'both')
  const bom = ref('')
  const inviteHandles = ref(['', '', ''])
  const revokeHandles = ref<string[]>([])
  const submitting = ref(false)
  const editing = shallowRef<MwmEntry | null>(null)
  const errors = ref<string[]>([])
  const conflict = ref(false)
  const notice = ref('')
  const inviteErrors = ref<string[]>([])
  const inviteBusy = ref(false)
  const removeProof = ref(false)
  const upload = useProofUpload(() => form.week, () => editing.value?.id)

  const entries = computed(() => account.value?.entries.filter((entry) =>
    entry.roster.some((member) => member.handle === account.value?.participant?.handle && member.state === 'confirmed'),
  ) ?? [])
  const occupied = computed(() => new Set(entries.value.map(({ week }) => week)))
  const choices = computed(() => WEEKS.filter(({ id }) => openWeeks.value?.includes(id) &&
    (editing.value ? id === editing.value.week : !occupied.value.has(id))))
  const pending = computed(() => editing.value?.roster.filter((member) => member.state === 'invited') ?? [])
  const inviteSlots = computed(() => 4 - (editing.value?.roster.filter((member) =>
    member.state === 'confirmed' || member.state === 'invited').length ?? 1) + revokeHandles.value.length)
  const invitesToSend = computed(() => inviteHandles.value.slice(0, inviteSlots.value).map((handle) => handle.trim()).filter(Boolean))
  const rosterChanged = computed(() => invitesToSend.value.length > 0 || revokeHandles.value.length > 0)

  function reset(entry?: MwmEntry) {
    upload.choose(null)
    editing.value = entry ?? null
    const checklist = entry ? JSON.parse(entry.checklist) as EntryChecklist : []
    Object.assign(form, emptyEntry(entry, checklist))
    Object.assign(hardware, hardwareFields(checklist))
    bom.value = entry ? String(entry.bom_cost_inr) : ''
    inviteHandles.value = ['', '', '']
    revokeHandles.value = []
    removeProof.value = false
    errors.value = []
    conflict.value = false
  }

  watch(() => account.value?.participant?.id, () => {
    reset()
    notice.value = ''
    inviteErrors.value = []
  })

  async function respond(id: string, action: 'accept' | 'decline') {
    if (inviteBusy.value) return
    const participantId = account.value?.participant?.id
    inviteBusy.value = true
    inviteErrors.value = []
    try {
      await $fetch(`/api/mwm/invite/${encodeURIComponent(id)}`, {
        method: 'POST', credentials: 'same-origin', body: { action },
      })
      if (account.value?.participant?.id !== participantId) return
      if (action === 'accept') setMwmMood('celebrate')
      await refresh()
    } catch (error) {
      if (account.value?.participant?.id !== participantId) return
      inviteErrors.value = errorList(error, 'Could not update the invite. Try again.')
      setMwmMood('oops')
    } finally {
      inviteBusy.value = false
    }
  }

  async function refreshEdit() {
    const id = editing.value?.id
    if (!await refresh()) return
    const latest = entries.value.find((entry) => entry.id === id && entry.status !== 'accepted')
    reset(latest)
  }

  async function submit(rosterOnly = false) {
    if (submitting.value || conflict.value) return
    errors.value = []
    notice.value = ''
    const current = editing.value
    if (rosterOnly && (!current || !rosterChanged.value)) return
    const participantId = account.value?.participant?.id
    const attachment = upload.attachment.value
    const videoPending = upload.file.value && !attachment
    const { week, ...fields } = form
    if (week === null || !choices.value.some(({ id }) => id === week) || (videoPending && !rosterOnly)) {
      errors.value = [videoPending ? 'Upload the selected video or remove it before submitting.' : 'Choose an open challenge week.']
      setMwmMood('oops')
      return
    }

    const b = bom.value.replace(/[₹,\s]/g, '')
    const checklist: EntryChecklist = [...form.checklist]
    if (hasHardware.value) for (const { id } of HARDWARE_CHECKLIST) {
      const { state, reason } = hardware[id]
      if (state) checklist.push(state === 'included' ? { id, state } : { id, state, reason })
    }
    const body: Partial<EntryCreateInput> = {
      ...fields, week, checklist, build_type: fields.build_type || undefined, bom_cost_inr: /^\d+$/.test(b) ? Number(b) : Number.NaN,
      proof_video_key: attachment?.key ?? (removeProof.value ? null : current?.proof_video_key ?? null),
      public_listing_consent: account.value?.participant?.under18 !== 1 && fields.public_listing_consent,
      invite_handles: invitesToSend.value,
      ...(attachment?.draftId ? { draftId: attachment.draftId } : {}),
    }
    // Client validation only checks the fields. The server clock gates the write.
    const check = rosterOnly ? null : validateEntry(body, new Date(FINAL_DEADLINE.getTime() - 1))
    if (check && !check.ok) {
      errors.value = check.errors
      setMwmMood('oops')
      return
    }

    submitting.value = true
    try {
      const base = '/api/mwm/entry'
      const changes = current ? { revision: current.revision, revoke_handles: revokeHandles.value } : {}
      const res = await $fetch<{ ok: true, id?: string, revision?: number, onTime?: boolean }>(
        current ? `${base}/${encodeURIComponent(current.id)}` : base,
        { method: 'POST', credentials: 'same-origin',
          body: rosterOnly ? { ...changes, invite_handles: invitesToSend.value } : { ...body, ...changes } },
      )
      if (account.value?.participant?.id !== participantId) return
      if (rosterOnly) {
        notice.value = 'Invitations saved.'
        if (await refresh()) {
          const latest = entries.value.find(entry => entry.id === current?.id)
          if (!latest || latest.status === 'accepted') reset()
          else if (latest.revision !== res.revision) {
            conflict.value = true
            errors.value = ['This entry changed. Refresh and try again.']
          }
          else {
            editing.value = latest
            inviteHandles.value = ['', '', '']
            revokeHandles.value = []
          }
        } else {
          conflict.value = true
          errors.value = ['Refresh to load the saved invitations.']
        }
        return
      }
      reset()
      notice.value = current ? 'Changes submitted for review.' : week === 0 ? 'Your Week 0 warm-up is in.'
        : res.onTime ? 'Build received on time.' : 'Build received after its on-time window.'
      setMwmMood('celebrate')
      await refresh()
    } catch (error) {
      if (account.value?.participant?.id !== participantId) return
      conflict.value = !!current && errorStatus(error) === 409
      errors.value = conflict.value ? ['This entry changed. Refresh and try again.'] : errorList(error)
      setMwmMood('oops')
    } finally {
      submitting.value = false
    }
  }

  return {
    form, bom, inviteHandles, revokeHandles, pending, inviteSlots, submitting, editing, entries, choices, errors, conflict, notice,
    inviteBusy, inviteErrors, removeProof, upload, hardware, hasHardware, rosterChanged, reset, respond, refreshEdit, submit,
  }
}
