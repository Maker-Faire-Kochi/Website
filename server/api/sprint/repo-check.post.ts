import { parseGithubRepoUrl } from '../../../shared/sprint/validate'
import { clientIp, rateLimited } from '../../utils/rateLimit'
import { readJsonBodyLimited } from '../../utils/readJsonBody'
import { verifyGithubRepo } from '../../utils/sprintGithub'
import { assertSameOrigin, requireSprintSession } from '../../utils/sprintSecurity'

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const session = await requireSprintSession(event)

  const ip = clientIp(event)
  if (rateLimited(`sprint:repocheck:ip:${ip}`, 20, 10 * 60 * 1000) || rateLimited(`sprint:repocheck:user:${session.authUserId}`, 15, 10 * 60 * 1000)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many repository checks. Wait a few minutes and try again.' })
  }

  const body = await readJsonBodyLimited<{ repoUrl?: unknown }>(event, 4 * 1024)
  const parsed = parseGithubRepoUrl(body?.repoUrl)
  if (!parsed) {
    setResponseStatus(event, 400)
    return { ok: false, error: 'Repository link must strictly match https://github.com/{owner}/{repo}.' }
  }

  const check = await verifyGithubRepo(parsed.canonicalUrl)
  return { ok: true, check }
})
