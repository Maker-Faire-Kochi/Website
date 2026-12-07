import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { PROOF_VIDEO, type WeekId } from '~~/shared/mwm/schedule'
import { errorList } from './errors'
import { setMwmMood } from './useMwmMood'

type UploadStatus = 'idle' | 'ready' | 'requesting' | 'uploading' | 'done' | 'error'
type Attachment = { key: string, draftId?: string }
type PutIntent = Attachment & { url: string, headers: Record<string, string> }

const MB = 1024 * 1024
export const PROOF_MAX_MB = Math.round(PROOF_VIDEO.maxBytes / MB)
export const PROOF_ACCEPT = Object.keys(PROOF_VIDEO.types).join(',')
export const PROOF_TYPES_LABEL = Object.values(PROOF_VIDEO.types).map((e) => e.toUpperCase()).join(', ')

/**
 * The optional proof video: ask the server for a signed URL (week-scoped key),
 * then PUT the file straight to storage with XHR so there is real progress and
 * a real cancel. The attachment is ready only once the PUT is done.
 */
export function useProofUpload(week: () => WeekId | null, entryId: () => string | undefined) {
  const file = shallowRef<File | null>(null)
  const status = ref<UploadStatus>('idle')
  const progress = ref(0)
  const message = ref('')
  const attachment = shallowRef<Attachment | null>(null)
  const busy = computed(() => status.value === 'requesting' || status.value === 'uploading')
  let xhr: XMLHttpRequest | null = null
  let version = 0

  function reset(msg = '') {
    version++
    const request = xhr
    xhr = null
    request?.abort()
    attachment.value = null
    progress.value = 0
    status.value = file.value ? 'ready' : 'idle'
    message.value = msg
  }

  function fail(msg: string) {
    status.value = 'error'
    message.value = msg
    setMwmMood('oops')
  }

  function choose(next: File | null) {
    file.value = null
    reset()
    if (!next) return
    if (!Object.hasOwn(PROOF_VIDEO.types, next.type)) {
      fail(`Choose a video in one of these formats: ${PROOF_TYPES_LABEL}.`)
    } else if (!next.size) {
      fail('That file is empty.')
    } else if (next.size > PROOF_VIDEO.maxBytes) {
      fail(`That video is ${Math.ceil(next.size / MB)} MB. The limit is ${PROOF_MAX_MB} MB.`)
    } else {
      file.value = next
      status.value = 'ready'
    }
  }

  async function start() {
    const video = file.value
    const selectedWeek = week()
    if (!video || selectedWeek === null || busy.value) return
    reset()
    const current = version
    status.value = 'requesting'
    try {
      const { url, key, draftId, headers } = await $fetch<PutIntent>('/api/mwm/upload-url', {
        method: 'POST', credentials: 'same-origin',
        body: { week: selectedWeek, size: video.size, contentType: video.type, entryId: entryId() },
      })
      if (current !== version) return

      status.value = 'uploading'
      const request = new XMLHttpRequest()
      xhr = request
      request.open('PUT', url)
      for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value)
      request.upload.onprogress = (event) => {
        if (current === version && event.lengthComputable) progress.value = Math.round(event.loaded * 100 / event.total)
      }
      request.onload = () => {
        if (current !== version) return
        xhr = null
        if (request.status < 200 || request.status >= 300) {
          fail('The upload failed. Try again.')
          return
        }
        attachment.value = { key, draftId }
        progress.value = 100
        status.value = 'done'
        message.value = 'Video uploaded.'
      }
      request.onerror = () => {
        if (current !== version) return
        xhr = null
        fail('The upload lost its connection. Try again.')
      }
      request.send(video)
    } catch (error) {
      if (current !== version) return
      xhr = null
      fail(errorList(error, 'Could not start the upload. Try again.').join(' '))
    }
  }

  // The key is filed under its week and entry or draft. Changing the target requires a new PUT.
  watch([week, entryId], () => {
    if (file.value) reset('The challenge or entry changed. Upload the video again.')
  }, { flush: 'sync' })
  onScopeDispose(() => reset())

  return { file, status, progress, message, attachment, busy, choose, start, cancel: () => reset('Upload cancelled.') }
}
