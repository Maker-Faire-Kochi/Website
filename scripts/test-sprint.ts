import assert from 'node:assert/strict'
import { DOCUMENTATION_CHECKLIST, SPRINT_WEEKS } from '../shared/sprint/constants'
import {
  neutralizeCsvCell,
  parseGithubRepoUrl,
  validateGithubUsername,
  validateRegistration,
  validateSafeHttpsUrl,
  validateSubmission,
} from '../shared/sprint/validate'

// 1. Registration validation
{
  const okSolo = validateRegistration({
    name: 'Asha Menon',
    email: 'asha@example.com',
    githubUsername: 'asha-menon',
    city: 'Kochi',
    district: 'Ernakulam',
    teamType: 'solo',
    buildAthonPref: 'kochi',
    publicListingConsent: false,
    featureConsent: false,
    privacyAcknowledged: true,
  })
  assert.equal(okSolo.ok, true, 'valid solo registration passes')

  const okDuo = validateRegistration({
    name: 'Asha Menon',
    email: 'asha@example.com',
    githubUsername: 'asha-menon',
    city: 'Calicut',
    district: 'Kozhikode',
    teamType: 'duo',
    teamName: 'Backwater Bots',
    partnerGithubUsername: '@octocat',
    buildAthonPref: 'calicut',
    publicListingConsent: true,
    featureConsent: false,
    privacyAcknowledged: true,
  })
  assert.equal(okDuo.ok, true, 'valid duo registration passes')
  if (okDuo.ok) {
    assert.equal(okDuo.data.partnerGithubUsername, 'octocat')
  }

  const extraKey = validateRegistration({
    name: 'Asha',
    email: 'asha@example.com',
    city: 'Kochi',
    district: 'Ernakulam',
    teamType: 'solo',
    buildAthonPref: 'online',
    publicListingConsent: false,
    featureConsent: false,
    privacyAcknowledged: true,
    role: 'reviewer',
  })
  assert.equal(extraKey.ok, false, 'unexpected property rejected')

  const badDistrict = validateRegistration({
    name: 'Asha',
    email: 'asha@example.com',
    githubUsername: 'asha-menon',
    city: 'Kochi',
    district: 'Atlantis',
    teamType: 'solo',
    buildAthonPref: 'online',
    publicListingConsent: false,
    featureConsent: false,
    privacyAcknowledged: true,
  })
  assert.equal(badDistrict.ok, false, 'invalid district rejected')

  const ctrlChar = validateRegistration({
    name: 'Asha\x00Menon',
    email: 'asha@example.com',
    githubUsername: 'asha-menon',
    city: 'Kochi',
    district: 'Ernakulam',
    teamType: 'solo',
    buildAthonPref: 'online',
    publicListingConsent: false,
    featureConsent: false,
    privacyAcknowledged: true,
  })
  assert.equal(ctrlChar.ok, false, 'control characters rejected')
}

// 2. Repo URL & SSRF URL validation
{
  assert.deepEqual(parseGithubRepoUrl('https://github.com/Maker-Faire-Kochi/Website'), {
    owner: 'Maker-Faire-Kochi',
    repo: 'Website',
    canonicalUrl: 'https://github.com/Maker-Faire-Kochi/Website',
  })
  assert.equal(parseGithubRepoUrl('https://github.com/owner/repo.git'), null, '.git suffix rejected')
  assert.equal(parseGithubRepoUrl('https://github.com/owner/repo/issues'), null, 'subpath rejected')
  assert.equal(parseGithubRepoUrl('https://gitlab.com/owner/repo'), null, 'non-GitHub host rejected')
  assert.equal(parseGithubRepoUrl('http://github.com/owner/repo'), null, 'non-HTTPS rejected')

  assert.equal(validateSafeHttpsUrl('https://youtu.be/dQw4w9WgXcQ'), 'https://youtu.be/dQw4w9WgXcQ')
  assert.equal(validateSafeHttpsUrl('http://example.com/video'), null, 'HTTP rejected')
  assert.equal(validateSafeHttpsUrl('https://localhost/video'), null, 'localhost rejected')
  assert.equal(validateSafeHttpsUrl('https://127.0.0.1/video'), null, 'IPv4 literal rejected')
  assert.equal(validateSafeHttpsUrl('https://169.254.169.254/latest/meta-data/'), null, 'metadata IP rejected')
  assert.equal(validateSafeHttpsUrl('https://user:pass@example.com/v'), null, 'URL credentials rejected')
}

// 3. Submission validation
{
  const allChecks = DOCUMENTATION_CHECKLIST.map(c => c.id)
  const validSub = validateSubmission({
    week: 0,
    projectTitle: 'Solar Soil Sensor',
    summary: 'An open-hardware soil moisture node built with scrap PVC and an ESP32.',
    repoUrl: 'https://github.com/octocat/Hello-World',
    videoUrl: 'https://example.com/demo.mp4',
    bomCostInr: 450,
    featureConsent: true,
    publicListingConsent: true,
    checklistConfirmed: allChecks,
    aiUsed: true,
    aiDisclosure: 'Used an LLM to format the BOM markdown table.',
  })
  assert.equal(validSub.ok, true, 'valid submission passes')

  const missingAiDisc = validateSubmission({
    week: 0,
    projectTitle: 'Solar Soil Sensor',
    summary: 'An open-hardware soil moisture node built with scrap PVC and an ESP32.',
    repoUrl: 'https://github.com/octocat/Hello-World',
    videoUrl: 'https://example.com/demo.mp4',
    bomCostInr: 450,
    featureConsent: false,
    publicListingConsent: false,
    checklistConfirmed: allChecks,
    aiUsed: true,
    aiDisclosure: '',
  })
  assert.equal(missingAiDisc.ok, false, 'AI disclosure required when aiUsed is true')

  const incompleteChecklist = validateSubmission({
    week: 0,
    projectTitle: 'Solar Soil Sensor',
    summary: 'An open-hardware soil moisture node built with scrap PVC and an ESP32.',
    repoUrl: 'https://github.com/octocat/Hello-World',
    videoUrl: 'https://example.com/demo.mp4',
    bomCostInr: 450,
    featureConsent: false,
    publicListingConsent: false,
    checklistConfirmed: allChecks.slice(0, 5),
    aiUsed: false,
  })
  assert.equal(incompleteChecklist.ok, false, 'incomplete documentation checklist rejected')
}

// 4. GitHub username & CSV neutralization
{
  assert.equal(validateGithubUsername('@maker-1'), 'maker-1')
  assert.equal(validateGithubUsername('-invalid'), null)
  assert.equal(neutralizeCsvCell('=CMD()'), `"'=CMD()"`)
  assert.equal(neutralizeCsvCell('+1+1'), `"'+1+1"`)
  assert.equal(neutralizeCsvCell('normal'), `"normal"`)
}

// 5. Release schedule integrity
{
  assert.equal(SPRINT_WEEKS.length, 5)
  for (let i = 1; i < SPRINT_WEEKS.length; i++) {
    assert.ok(
      new Date(SPRINT_WEEKS[i]!.releaseIso).getTime() > new Date(SPRINT_WEEKS[i - 1]!.releaseIso).getTime(),
      `Week ${i} releases after Week ${i - 1}`,
    )
  }
}

console.log('All Make with Makey sprint validation & security checks passed')
