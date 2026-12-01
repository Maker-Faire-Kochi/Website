import { DOCUMENTATION_CHECKLIST } from '../../shared/sprint/constants'
import { parseGithubRepoUrl } from '../../shared/sprint/validate'
import type { RepoCheckResult } from '../../shared/sprint/types'

const APPROVED_LICENSE_SPDX = new Set([
  'MIT',
  'Apache-2.0',
  'CERN-OHL-P-2.0',
  'CERN-OHL-P',
  'CC-BY-SA-4.0',
])

const SECTION_KEYWORDS: Record<string, RegExp> = {
  header: /^#\s+.+/m,
  problem: /(the\s+problem|problem\s+statement|why\s+we\s+built)/i,
  demo: /(^|\n)#+\s*demo\b|demo\s+video|live\s+demo/i,
  how_it_works: /how\s+it\s+works/i,
  bom: /(bill\s+of\s+materials|\bbom\b|parts\s+list)/i,
  build_steps: /(build\s+steps|assembly|instructions|how\s+to\s+build)/i,
  code_and_files: /(code\s+and\s+files|source\s+code|cad\s+files|schematic)/i,
  proof_it_works: /(proof\s+it\s+works|testing|verification|test\s+results)/i,
  what_we_learned: /(what\s+we\s+learned|learnings|retrospective|takeaways)/i,
  credits_and_ai: /(credits\s+and\s+ai|ai\s+use|ai\s+disclosure|acknowledg)/i,
}

/**
 * Verify a GitHub repository using ONLY the fixed https://api.github.com host.
 * Never fetches arbitrary user-supplied URLs.
 * If GitHub is rate-limited or unreachable, returns unavailable: true and ok: false
 * so a submission is never auto-accepted on check failure.
 */
export async function verifyGithubRepo(repoUrl: string): Promise<RepoCheckResult> {
  const parsed = parseGithubRepoUrl(repoUrl)
  const checkedAt = new Date().toISOString()

  if (!parsed) {
    return {
      checkedAt,
      ok: false,
      reachable: false,
      repoFullName: '',
      licenseFound: false,
      readmeFound: false,
      readmeSectionsFound: [],
      readmeSectionsMissing: DOCUMENTATION_CHECKLIST.map(c => c.title),
      notes: ['Repository URL must strictly match https://github.com/{owner}/{repo}.'],
    }
  }

  const { owner, repo } = parsed
  const repoFullName = `${owner}/${repo}`
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MakerFaireKochi-MakeWithMakey/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  }

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
      headers,
      signal: AbortSignal.timeout(7000),
    })

    if (repoRes.status === 403 || repoRes.status === 429) {
      return {
        checkedAt,
        ok: false,
        reachable: false,
        unavailable: true,
        repoFullName,
        licenseFound: false,
        readmeFound: false,
        readmeSectionsFound: [],
        readmeSectionsMissing: DOCUMENTATION_CHECKLIST.map(c => c.title),
        notes: ['GitHub API rate limit reached. Automated check unavailable — manual reviewer verification required.'],
      }
    }

    if (!repoRes.ok) {
      return {
        checkedAt,
        ok: false,
        reachable: false,
        repoFullName,
        licenseFound: false,
        readmeFound: false,
        readmeSectionsFound: [],
        readmeSectionsMissing: DOCUMENTATION_CHECKLIST.map(c => c.title),
        notes: [`Repository could not be accessed on GitHub (HTTP ${repoRes.status}). Make sure it is public.`],
      }
    }

    const repoData = await repoRes.json() as {
      private?: boolean
      default_branch?: string
      license?: { spdx_id?: string | null } | null
    }

    if (repoData.private) {
      return {
        checkedAt,
        ok: false,
        reachable: false,
        repoFullName,
        licenseFound: false,
        readmeFound: false,
        readmeSectionsFound: [],
        readmeSectionsMissing: DOCUMENTATION_CHECKLIST.map(c => c.title),
        notes: ['Repository must be public.'],
      }
    }

    const licenseSpdx = repoData.license?.spdx_id || null
    const licenseFound = Boolean(licenseSpdx && licenseSpdx !== 'NOASSERTION')
    const notes: string[] = []

    if (!licenseFound) {
      notes.push('LICENSE file not detected. Add MIT, Apache-2.0, CERN-OHL-P, or CC BY-SA 4.0.')
    } else if (licenseSpdx && !APPROVED_LICENSE_SPDX.has(licenseSpdx)) {
      notes.push(`Detected licence (${licenseSpdx}). Approved licences: MIT, Apache-2.0, CERN-OHL-P, CC BY-SA 4.0.`)
    }

    // Fetch README via fixed GitHub API host
    let readmeFound = false
    let readmeText = ''
    const readmeRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`, {
      headers,
      signal: AbortSignal.timeout(7000),
    })

    if (readmeRes.ok) {
      const readmeJson = await readmeRes.json() as { content?: string, encoding?: string }
      if (readmeJson.content && readmeJson.encoding === 'base64') {
        readmeFound = true
        const clean = readmeJson.content.replace(/\s+/g, '')
        const bin = atob(clean)
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        readmeText = new TextDecoder().decode(bytes)
      }
    } else {
      notes.push('README.md not found in repository root.')
    }

    const found: string[] = []
    const missing: string[] = []

    for (const item of DOCUMENTATION_CHECKLIST) {
      const re = SECTION_KEYWORDS[item.id]
      if (readmeFound && re && re.test(readmeText)) {
        found.push(item.title)
      } else {
        missing.push(item.title)
      }
    }

    if (missing.length > 0) {
      notes.push(`README missing: ${missing.join(', ')}.`)
    }

    const ok = licenseFound && readmeFound && missing.length === 0

    return {
      checkedAt,
      ok,
      reachable: true,
      repoFullName,
      defaultBranch: repoData.default_branch,
      licenseSpdx,
      licenseFound,
      readmeFound,
      readmeSectionsFound: found,
      readmeSectionsMissing: missing,
      notes,
    }
  } catch {
    return {
      checkedAt,
      ok: false,
      reachable: false,
      unavailable: true,
      repoFullName,
      licenseFound: false,
      readmeFound: false,
      readmeSectionsFound: [],
      readmeSectionsMissing: DOCUMENTATION_CHECKLIST.map(c => c.title),
      notes: ['Could not reach GitHub API right now. Manual reviewer check required.'],
    }
  }
}
