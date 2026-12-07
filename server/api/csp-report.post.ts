import type { H3Event } from 'h3'
import { clientIp, rateLimited } from '../utils/rateLimit'

const MAX_BYTES = 16 * 1024
const WINDOW_MS = 15 * 60 * 1000

async function* reportChunks(event: H3Event): AsyncGenerator<Uint8Array> {
  const request = event.node.req
  if (!event.web?.request && !('__unenv__' in request)) {
    // Keep a native Node request open long enough to send 413 on overflow.
    try {
      yield* request.iterator({ destroyOnReturn: false })
    } finally {
      request.resume()
    }
    return
  }

  const reader = getRequestWebStream(event)?.getReader()
  if (!reader) return
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      yield value
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function readReportBody(event: H3Event): Promise<unknown> {
  if (Number(getRequestHeader(event, 'content-length')) > MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Request body too large' })
  }

  const body = new Uint8Array(MAX_BYTES)
  let offset = 0
  for await (const chunk of reportChunks(event)) {
    if (offset + chunk.byteLength > MAX_BYTES) {
      throw createError({ statusCode: 413, statusMessage: 'Request body too large' })
    }
    body.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return JSON.parse(new TextDecoder().decode(body.subarray(0, offset)))
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid JSON body' })
  }
}

function reportObject(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
}

function logViolation(directive: unknown, blockedUrl: unknown) {
  // Older reports can append the directive's source list. Keep only its name.
  const name = typeof directive === 'string' ? /^[a-z][a-z0-9-]{0,63}(?=\s|$)/i.exec(directive)?.[0] : undefined
  const url = typeof blockedUrl === 'string' ? URL.parse(blockedUrl) : null
  const host = url && /^(?:https?|wss?):$/.test(url.protocol) ? url.hostname : ''

  console.info(`[csp-report] ${JSON.stringify({ directive: name || '-', blockedHost: host.slice(0, 253) || '-' })}`)
}

export default defineEventHandler(async (event) => {
  if (rateLimited(`csp-report:ip:${clientIp(event)}`, 60, WINDOW_MS)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many CSP reports' })
  }

  const contentType = getRequestHeader(event, 'content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (contentType !== 'application/csp-report' && contentType !== 'application/reports+json') {
    throw createError({ statusCode: 415, statusMessage: 'Unsupported CSP report content type' })
  }

  const body = await readReportBody(event)
  if (contentType === 'application/csp-report') {
    const report = reportObject(reportObject(body)?.['csp-report'])
    if (report) logViolation(report['violated-directive'] ?? report['effective-directive'], report['blocked-uri'])
  } else if (Array.isArray(body)) {
    for (const entry of body) {
      const report = reportObject(entry)
      if (report?.type !== 'csp-violation') continue
      const violation = reportObject(report.body)
      if (violation) logViolation(violation.effectiveDirective, violation.blockedURL)
    }
  }

  return sendNoContent(event, 204)
})
