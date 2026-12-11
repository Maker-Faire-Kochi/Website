/**
 * Passport photos. Private: only the participant and organizers can read them, through
 * same-origin routes backed by the Worker's R2 binding. Never add a photo field to a public DTO.
 */
export const PASSPORT_PHOTO = {
  /** Passport ratio 35:45, encoded in the browser before upload. */
  width: 600,
  height: 771,
  maxBytes: 2 * 1024 * 1024,
  types: { 'image/webp': 'webp', 'image/jpeg': 'jpg' } as Record<string, string>,
} as const

export function photoKeyPrefix(participantId: string) {
  return `mwm/photos/${participantId}/`
}

/** The photo's real format from its first bytes, so a declared Content-Type cannot lie. */
export function sniffPhotoType(bytes: Uint8Array): 'image/webp' | 'image/jpeg' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg'
  return null
}
