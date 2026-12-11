import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { PASSPORT_PHOTO } from '~~/shared/mwm/photo'
import { errorList } from './errors'
import { useMwmAccount } from './useMwmAccount'

type PhotoStatus = 'idle' | 'processing' | 'ready' | 'uploading' | 'saving' | 'removing' | 'done' | 'error'

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic'
/** Anything bigger is not a phone photo; refuse it before decoding eats memory. */
const MAX_SOURCE_BYTES = 30 * 1024 * 1024

async function decode(file: File): Promise<{ image: CanvasImageSource, width: number, height: number, close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
    } catch {
      // Older Safari rejects the options bag or the format; try the <img> path.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85))
}

/**
 * Centre-crop to the passport ratio (35:45) at 600x771 and re-encode.
 * Drawing through a canvas keeps only pixels, so EXIF metadata (GPS position,
 * camera, timestamps) never leaves the device.
 */
async function passportCrop(file: File): Promise<Blob> {
  const { image, width, height, close } = await decode(file)
  try {
    const { width: outW, height: outH } = PASSPORT_PHOTO
    const ratio = outW / outH
    const cropW = width / height > ratio ? height * ratio : width
    const cropH = width / height > ratio ? height : width / ratio
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas')
    ctx.fillStyle = '#fff' // Transparent PNGs land on white, like a printed photo.
    ctx.fillRect(0, 0, outW, outH)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, (width - cropW) / 2, (height - cropH) / 2, cropW, cropH, 0, 0, outW, outH)
    // Safari < 16 cannot encode WebP and silently hands back a PNG; fall back to JPEG then.
    const webp = await toBlob(canvas, 'image/webp')
    const blob = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg')
    if (!blob || !Object.hasOwn(PASSPORT_PHOTO.types, blob.type)) throw new Error('encode')
    return blob
  } finally {
    close()
  }
}

/** Pick → crop in the browser → signed PUT to private storage → attach → refresh /me. */
export function usePassportPhoto() {
  const { refresh } = useMwmAccount()
  const blob = shallowRef<Blob | null>(null)
  const preview = ref('')
  const status = ref<PhotoStatus>('idle')
  const progress = ref(0)
  const message = ref('')
  const busy = computed(() => ['processing', 'uploading', 'saving', 'removing'].includes(status.value))
  let xhr: XMLHttpRequest | null = null
  let version = 0

  function setPreview(next: Blob | null) {
    if (preview.value) URL.revokeObjectURL(preview.value)
    blob.value = next
    preview.value = next ? URL.createObjectURL(next) : ''
  }

  function fail(text: string) {
    status.value = 'error'
    message.value = text
  }

  function clear(text = '') {
    version++
    xhr?.abort()
    xhr = null
    setPreview(null)
    progress.value = 0
    status.value = 'idle'
    message.value = text
  }

  async function choose(file: File | null) {
    clear()
    if (!file) return
    const current = version
    if (file.type && !file.type.startsWith('image/')) return fail('Choose a photo (JPEG, PNG, WebP or HEIC).')
    if (file.size > MAX_SOURCE_BYTES) return fail('That photo is too large. Choose one under 30 MB.')
    status.value = 'processing'
    message.value = 'Preparing your photo…'
    try {
      const cropped = await passportCrop(file)
      if (current !== version) return
      if (cropped.size > PASSPORT_PHOTO.maxBytes) return fail('That photo is too detailed to save. Try another one.')
      setPreview(cropped)
      status.value = 'ready'
      message.value = 'Preview ready. Save it to your passport, or choose another photo.'
    } catch {
      if (current === version) fail('Could not read that photo. Try a JPEG or PNG.')
    }
  }

  /** POST the cropped photo to the site itself (same origin: no CORS, no storage keys in the browser). */
  function upload(body: Blob, current: number) {
    return new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest()
      xhr = request
      request.open('POST', '/api/mwm/photo')
      request.withCredentials = true
      request.setRequestHeader('Content-Type', body.type)
      request.upload.onprogress = (event) => {
        if (current === version && event.lengthComputable) progress.value = Math.round(event.loaded * 100 / event.total)
      }
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) return resolve()
        let reason = ''
        try { reason = JSON.parse(request.responseText)?.statusMessage || '' } catch { /* not JSON */ }
        reject(Object.assign(new Error('http'), { reason: reason || `The photo was not saved (error ${request.status}). Try again.` }))
      }
      request.onerror = () => reject(Object.assign(new Error('network'), { reason: 'The upload failed. Check your connection and try again.' }))
      request.onabort = () => reject(new Error('abort'))
      request.send(body)
    })
  }

  async function save() {
    const photo = blob.value
    if (!photo || busy.value) return
    const current = ++version
    status.value = 'uploading'
    progress.value = 0
    message.value = 'Uploading your photo…'
    try {
      try {
        await upload(photo, current)
      } catch (error) {
        const reason = (error as { reason?: string }).reason
        if (current === version && reason) fail(reason)
        return
      } finally {
        xhr = null
      }
      status.value = 'saving'
      message.value = 'Saving your photo…'
      if (current !== version) return
      await refresh()
      if (current !== version) return
      setPreview(null)
      status.value = 'done'
      message.value = 'Photo saved to your passport.'
    } catch (error) {
      if (current === version) fail(errorList(error, 'Could not save your photo. Try again.').join(' '))
    }
  }

  async function remove() {
    if (busy.value) return
    const current = ++version
    status.value = 'removing'
    message.value = 'Removing your photo…'
    try {
      await $fetch('/api/mwm/photo', { method: 'DELETE', credentials: 'same-origin' })
      if (current !== version) return
      await refresh()
      if (current !== version) return
      status.value = 'done'
      message.value = 'Photo removed.'
    } catch (error) {
      if (current === version) fail(errorList(error, 'Could not remove your photo. Try again.').join(' '))
    }
  }

  onScopeDispose(() => clear())

  return { preview, status, progress, message, busy, choose, save, remove, clear }
}
