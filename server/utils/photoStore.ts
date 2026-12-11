import type { H3Event } from 'h3'

/**
 * Passport photos live in the `mwm-proof` bucket under `mwm/photos/`, reached through the Worker's
 * R2 binding (`MWM_BUCKET` in wrangler.jsonc). Photos are at most 2 MB, so the Worker receives them
 * itself: no presigned URL, no bucket CORS and no S3 keys are involved (an R2 error response carries
 * no CORS headers, so a browser PUT that R2 refuses only ever shows up as a network error).
 */
export interface PhotoBucket {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>, size: number, httpMetadata?: { contentType?: string } } | null>
  delete(key: string): Promise<void>
}

export function photoBucket(event: H3Event): PhotoBucket {
  const bucket = (event.context.cloudflare?.env as { MWM_BUCKET?: PhotoBucket } | undefined)?.MWM_BUCKET
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Photo storage is not configured' })
  return bucket
}

/** Best effort: a failed delete only leaves an orphan object, never a broken passport. */
export async function deletePhoto(bucket: PhotoBucket, key: string) {
  try {
    await bucket.delete(key)
  } catch (err) {
    console.error('[photos] delete failed', err)
  }
}
