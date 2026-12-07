import { AwsClient } from 'aws4fetch'

/**
 * Cloudflare R2 through its S3 API. Proof videos go browser -> R2 on a
 * presigned PUT, so the 500 MB never passes through the Worker.
 */
function r2() {
  const c = useRuntimeConfig()
  return {
    accountId: String(c.r2AccountId || ''),
    accessKeyId: String(c.r2AccessKeyId || ''),
    secretAccessKey: String(c.r2SecretAccessKey || ''),
    bucket: String(c.r2Bucket || ''),
  }
}

export function r2Configured(): boolean {
  const c = r2()
  return !!(c.accountId && c.accessKeyId && c.secretAccessKey && c.bucket)
}

function client() {
  const c = r2()
  const aws = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: 's3', region: 'auto' })
  const url = (key: string, expires?: number) => {
    const u = new URL(`https://${c.accountId}.r2.cloudflarestorage.com/${c.bucket}/${key}`)
    if (expires) u.searchParams.set('X-Amz-Expires', String(expires))
    return u.toString()
  }
  return { aws, url }
}

/** Query-signed PUT. Content-Type and Content-Length are signed, so the upload must match both. */
export async function presignPut(
  key: string, contentType: string, size: number, { createOnly = false } = {},
): Promise<string> {
  const { aws, url } = client()
  const headers = new Headers({ 'Content-Type': contentType, 'Content-Length': String(size) })
  if (createOnly) headers.set('If-None-Match', '*')
  const req = await aws.sign(url(key, 900), {
    method: 'PUT',
    headers,
    aws: { signQuery: true, allHeaders: true },
  })
  return req.url
}

export async function presignGet(key: string): Promise<string> {
  const { aws, url } = client()
  const req = await aws.sign(url(key, 600), { method: 'GET', aws: { signQuery: true } })
  return req.url
}

type R2ObjectMetadata = { size: number, contentType: string }

export function r2ObjectExists(key: string): Promise<boolean>
export function r2ObjectExists(key: string, options: { metadata: true }): Promise<R2ObjectMetadata | null>
export async function r2ObjectExists(
  key: string, options?: { metadata: true },
): Promise<boolean | R2ObjectMetadata | null> {
  const { aws, url } = client()
  try {
    const res = await aws.fetch(url(key), { method: 'HEAD' })
    if (res.status !== 200 && res.status !== 404) console.error('[r2] HEAD', res.status)
    if (!options) return res.ok
    const size = res.headers.get('content-length')
    const contentType = res.headers.get('content-type')
    return res.ok && size !== null && contentType ? { size: Number(size), contentType } : null
  } catch (err) {
    console.error('[r2] HEAD failed', err)
    return options ? null : false
  }
}
