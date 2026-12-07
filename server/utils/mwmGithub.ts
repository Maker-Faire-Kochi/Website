import type { RepoCheck } from '../../shared/mwm/types'
import { githubRepository } from '../../shared/mwm/validate'

export async function checkMwmRepository(repoUrl: string, token: string, override: boolean): Promise<RepoCheck | 409 | 503> {
  if (import.meta.dev && process.env.NUXT_MWM_REPO_CHECK === 'off') return 'skipped'
  const repo = githubRepository(repoUrl)
  if (!repo) return 409

  try {
    const url = `https://api.github.com/repos/${repo.owner}/${repo.repo}`
    const options: RequestInit = {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Make-with-Makey',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
    const metadata = await fetch(url, options)
    if (metadata.status === 200) {
      const details = await metadata.json() as { private?: unknown } | null
      if (details?.private === true) return 409
      if (details?.private === false) {
        const readme = await fetch(`${url}/readme`, options)
        await readme.body?.cancel()
        if (readme.status === 200) return 'verified'
        if (readme.status === 404) return 409
      }
    } else {
      await metadata.body?.cancel()
      if (metadata.status === 404) return 409
    }
  } catch {
    // A timeout, invalid response or network failure leaves the check unavailable.
  }
  return override ? 'overridden' : 503
}
