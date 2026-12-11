/**
 * Passport photos. Private: only the participant and organizers ever get a
 * (signed) link. Never add a photo field to a public DTO in publish.ts.
 */
export const PASSPORT_PHOTO = {
  /** Passport ratio 35:45, encoded in the browser before upload. */
  width: 600,
  height: 771,
  maxBytes: 2 * 1024 * 1024,
  types: { 'image/webp': 'webp', 'image/jpeg': 'jpg' } as Record<string, string>,
} as const

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const PHOTO_KEY_RE = new RegExp(`^mwm/photos/${UUID}/${UUID}\\.(?:webp|jpg)$`)

export function photoKeyPrefix(participantId: string) {
  return `mwm/photos/${participantId}/`
}

/** The only key shape /api/mwm/photo-url hands out, under the caller's own folder. */
export function isOwnPhotoKey(key: unknown, participantId: string): key is string {
  return typeof key === 'string' && PHOTO_KEY_RE.test(key) && key.startsWith(photoKeyPrefix(participantId))
}

export function validatePhotoUpload(raw: { contentType?: unknown, size?: unknown } | null) {
  const contentType = raw?.contentType
  const size = raw?.size
  const ext = typeof contentType === 'string' && Object.hasOwn(PASSPORT_PHOTO.types, contentType)
    ? PASSPORT_PHOTO.types[contentType] : undefined
  if (!ext || typeof contentType !== 'string') return { ok: false as const, error: 'Upload a WebP or JPEG photo' }
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 1) return { ok: false as const, error: 'The photo is empty' }
  if (size > PASSPORT_PHOTO.maxBytes) return { ok: false as const, error: 'The photo is over 2 MB' }
  return { ok: true as const, data: { contentType, size, ext } }
}
