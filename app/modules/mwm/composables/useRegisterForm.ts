import { computed, reactive, ref, watch } from 'vue'
import type { ParticipantInput } from '~~/shared/mwm/types'
import { validateParticipant, validateProfile } from '~~/shared/mwm/validate'
import { errorList } from './errors'
import { useMwmAccount } from './useMwmAccount'
import { setMwmMood } from './useMwmMood'

export function useRegisterForm() {
  const { account, refresh } = useMwmAccount()
  const completeProfile = computed(() =>
    account.value?.participant?.designation === 'other' && !account.value.participant.designation_other)
  const empty = () => {
    const maker = account.value?.participant
    return {
      name: account.value?.name ?? '', city: maker?.city ?? '', district: maker?.district ?? '',
      buildathon: maker?.buildathon ?? '', github_username: '', designation: '', designation_other: '',
      organisation: maker?.organisation ?? '', phone: maker?.phone ?? '',
      under18: false, guardian_consent: false, public_listing_consent: false, map_count_consent: false, feature_consent: false, website: '',
    }
  }
  const form = reactive(empty())
  const submitting = ref(false)
  const saved = ref(false)
  const errors = ref<string[]>([])

  watch([() => account.value?.email, () => account.value?.participant?.id], () => {
    Object.assign(form, empty())
    saved.value = false
    errors.value = []
  })

  // Consent only means something for an under-18.
  watch(() => form.under18, (minor) => {
    if (minor) form.public_listing_consent = false
    else form.guardian_consent = false
  })

  async function submit() {
    if (submitting.value || (saved.value && !completeProfile.value)) return
    errors.value = []
    const body = { ...form } as ParticipantInput
    const profile = completeProfile.value
    const check = profile ? validateProfile(body) : validateParticipant(body)
    if (!check.ok) {
      errors.value = check.errors
      setMwmMood('oops')
      return
    }
    const email = account.value?.email
    submitting.value = true
    try {
      await $fetch(profile ? '/api/mwm/profile' : '/api/mwm/register', { method: 'POST', credentials: 'same-origin',
        body: profile ? check.data : body })
      if (account.value?.email !== email) return
      saved.value = true
      setMwmMood('celebrate')
      await refresh()
    } catch (error) {
      if (account.value?.email !== email) return
      errors.value = errorList(error)
      setMwmMood('oops')
    } finally {
      submitting.value = false
    }
  }

  return { form, submitting, saved, errors, completeProfile, submit }
}
