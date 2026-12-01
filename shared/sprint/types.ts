import type { BuildAthonPref, EntryStatus, KeralaDistrict } from './constants'

export interface SprintSessionUser {
  authUserId: string
  participantId: string | null
  email: string | null
  githubLinked: boolean
  githubId: string | null
  githubUsername: string | null
  githubProfileUrl: string | null
  providers: string[]
  registered: boolean
  isReviewer: boolean
  displayName?: string
  handle?: string
}

export interface SprintTeamPublic {
  id: string
  teamName: string
  teamType: 'solo' | 'duo'
  teamLeaderId: string
  members: {
    participantId: string
    name: string
    githubUsername: string | null
    role: 'leader' | 'member'
  }[]
}

export interface SprintParticipantPublic {
  id: string
  handle: string
  name: string
  city: string
  district: KeralaDistrict
  githubUsername: string
  teamType: 'solo' | 'duo'
  teamName: string | null
  partnerGithubUsername: string | null
  buildAthonPref: BuildAthonPref
  publicListingConsent: boolean
  featureConsent: boolean
}

export interface SprintRegistrationPayload {
  name: string
  email: string
  githubUsername: string
  city: string
  district: KeralaDistrict
  teamType: 'solo' | 'duo'
  teamName?: string
  partnerGithubUsername?: string
  buildAthonPref: BuildAthonPref
  publicListingConsent: boolean
  featureConsent: boolean
  privacyAcknowledged: boolean
}

export interface RepoCheckResult {
  checkedAt: string
  ok: boolean
  reachable: boolean
  unavailable?: boolean
  repoFullName: string
  defaultBranch?: string
  licenseSpdx?: string | null
  licenseFound: boolean
  readmeFound: boolean
  readmeSectionsFound: string[]
  readmeSectionsMissing: string[]
  notes: string[]
}

export interface SprintSubmissionPayload {
  week: 0 | 1 | 2 | 3 | 4
  projectTitle: string
  summary: string
  repoUrl: string
  liveDemoUrl?: string
  videoUrl: string
  partnerGithubUsername?: string
  bomCostInr: number
  featureConsent: boolean
  publicListingConsent: boolean
  checklistConfirmed: string[]
  aiUsed: boolean
  aiDisclosure?: string
}

export interface SprintEntryPublic {
  id: string
  week: 0 | 1 | 2 | 3 | 4
  projectTitle: string
  summary: string
  city: string
  district: KeralaDistrict
  teamName: string | null
  members: { name: string, handle: string, githubUsername: string }[]
  repoUrl: string
  liveDemoUrl: string | null
  videoUrl: string
  bomCostInr: number
  acceptedAt: string
}

export interface SprintStampPublic {
  week: 0 | 1 | 2 | 3 | 4
  entryId: string
  projectTitle: string
  city: string
  district: KeralaDistrict
  stampedAt: string
}

export interface SprintPassportPublic {
  passportNumber: string
  handle: string
  name: string
  city: string
  district: KeralaDistrict
  githubUsername: string
  stamps: SprintStampPublic[]
  milestoneLevel: 'none' | 'sticker' | 'round_badge' | 'pcb_badge' | 'tshirt'
  acceptedCount: number
}

export interface ChallengeBriefPublic {
  week: 0 | 1 | 2 | 3 | 4
  label: string
  codename: string
  releaseIso: string
  releaseDateLabel: string
  unlocked: boolean
  title?: string
  summary?: string
  problem?: string
  mustHaves?: string[]
  stretchGoals?: string[]
  startingPoints?: string[]
  whereItCanGo?: string[]
}

export interface ReviewerQueueItem {
  id: string
  week: 0 | 1 | 2 | 3 | 4
  projectTitle: string
  summary: string
  status: EntryStatus
  repoUrl: string
  liveDemoUrl: string | null
  videoUrl: string
  bomCostInr: number
  city: string
  district: KeralaDistrict
  submittedAt: string
  updatedAt: string
  slaDeadlineAt: string
  repoChecks: RepoCheckResult | null
  checklistConfirmed: string[]
  aiUsed: boolean
  aiDisclosure: string | null
  reviewerNote: string | null
  members: { name: string, githubUsername: string, role: 'lead' | 'partner' }[]
}
