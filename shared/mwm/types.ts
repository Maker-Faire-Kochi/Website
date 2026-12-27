import type { HARDWARE_CHECKLIST, SOFTWARE_CHECKLIST, WeekId } from './schedule'
import type { KeralaDistrict } from './places'

export interface MwmBrief {
  summary: string
  mustHave: string[]
  stretch: string[]
  startingPoints: string
  whyHere: string
}

export type MwmChallengePreview = { id: WeekId, label: string, /** null until it opens */ dropsAt: string | null, short?: string }
export type MwmChallenge = MwmChallengePreview | (MwmChallengePreview & MwmBrief)

export interface MwmInvitation {
  entryId: string
  week: WeekId
  team_name: string
  project_title: string
  leadName: string
}

export const BUILDATHON = [
  { value: 'kochi', label: 'Kochi' },
  { value: 'calicut', label: 'Calicut' },
  { value: 'online', label: 'Online only' },
] as const

export type BuildathonValue = (typeof BUILDATHON)[number]['value']

export interface RegistrationInput {
  name: string
  email: string
  city: string
  team: string
  buildathon: BuildathonValue | ''
  under18: boolean
  guardianConsent: boolean
  /** Honeypot — must stay empty. */
  website: string
}

export interface SubmissionInput {
  email: string
  week: WeekId | null
  projectName: string
  team: string
  city: string
  projectUrl: string
  demoUrl: string
  bomCostInr: number | null
  /** R2 object key from /api/mwm/upload-url, or '' when no file was uploaded. */
  proofVideoKey: string
  aiDisclosed: boolean
  consentFeature: boolean
  notes: string
  website: string
}

export function emptyRegistration(): RegistrationInput {
  return { name: '', email: '', city: '', team: '', buildathon: '', under18: false, guardianConsent: false, website: '' }
}

export function emptySubmission(): SubmissionInput {
  return {
    email: '', week: null, projectName: '', team: '', city: '', projectUrl: '', demoUrl: '',
    bomCostInr: null, proofVideoKey: '', aiDisclosed: false, consentFeature: false, notes: '', website: '',
  }
}

/** DB rows (snake_case), as inserted by the server routes. */
export interface RegistrationRow {
  name: string
  email: string
  city: string
  team: string | null
  buildathon: BuildathonValue
  under18: boolean
  guardian_consent: boolean
}

export interface SubmissionRow {
  email: string
  week: WeekId
  project_name: string
  team: string
  city: string
  project_url: string
  demo_url: string
  bom_cost_inr: number
  proof_video_key: string | null
  ai_disclosed: boolean
  consent_feature: boolean
  notes: string | null
}

export const SUBMISSION_STATUS = [
  { value: 'pending', label: 'Pending review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'needs_changes', label: 'Needs changes' },
  { value: 'not_accepted', label: 'Not accepted' },
] as const

export type SubmissionStatus = (typeof SUBMISSION_STATUS)[number]['value']

export type ChecklistId = (typeof SOFTWARE_CHECKLIST)[number]['id']
export type HardwareChecklistId = (typeof HARDWARE_CHECKLIST)[number]['id']
export type HardwareCheck = { id: HardwareChecklistId, state: 'included' | 'not_applicable', reason?: string }
export type EntryChecklist = (ChecklistId | HardwareCheck)[]

export const DESIGNATIONS = ['student', 'professional', 'educator', 'hobbyist', 'other'] as const
export type Designation = (typeof DESIGNATIONS)[number]
export const BUILD_TYPES = ['software', 'hardware', 'both'] as const
export type BuildType = (typeof BUILD_TYPES)[number]
export const BUILD_TYPE_LABELS = { software: 'Software', hardware: 'Hardware', both: 'Software and hardware' } as const
export type RepoCheck = 'verified' | 'overridden' | 'skipped'

export type EntryStatus = 'pending_review' | 'accepted' | 'requires_action' | 'rejected'
export type RejectReason = 'copied' | 'spam' | 'incomplete' | 'other'
type D1Flag = 0 | 1

export interface ProfileInput {
  city: string
  district: KeralaDistrict
  buildathon: BuildathonValue
  designation: Designation
  designation_other?: string | null
  organisation?: string | null
  phone?: string | null
}

export type ProfileDetails = Required<ProfileInput>

export interface ParticipantInput extends ProfileInput {
  name: string
  github_username?: string | null
  under18: boolean
  guardian_consent?: boolean
  public_listing_consent: boolean
  map_count_consent?: boolean
  feature_consent: boolean
  website?: string
}

export interface ParticipantDetails<Flag = boolean> extends ProfileDetails {
  name: string
  github_username: string | null
  under18: Flag
  guardian_consent: Flag
  public_listing_consent: Flag
  map_count_consent: Flag
  feature_consent: Flag
}

export interface ParticipantRow extends ParticipantDetails<D1Flag> {
  id: string
  clerk_user_id: string
  email: string
  handle: string
  passport_number: string
  /** Private R2 key (migration 0010). Never in /me, public DTOs or CSV exports. */
  photo_key: string | null
  photo_updated_at: string | null
  created_at: string
  updated_at: string
}

export interface EntryInput {
  week: WeekId
  build_type: BuildType
  team_name: string
  project_title: string
  summary: string
  repo_url: string
  demo_url?: string | null
  video_url?: string | null
  proof_video_key?: string | null
  bom_cost_inr: number
  ai_used: boolean
  ai_disclosure?: string | null
  checklist: EntryChecklist
  feature_consent: boolean
  public_listing_consent: boolean
  invite_handles?: string[]
  website?: string
}

export interface EntryCreateInput extends EntryInput {
  draftId?: string
}

export interface EntryUpdateInput extends Partial<EntryInput> {
  revision: number
  revoke_handles?: string[]
}

export interface EntryDetails<Flag = boolean> {
  week: WeekId
  build_type: BuildType | null
  team_name: string
  project_title: string
  summary: string
  repo_url: string
  demo_url: string | null
  video_url: string | null
  proof_video_key: string | null
  bom_cost_inr: number
  ai_used: Flag
  ai_disclosure: string | null
  feature_consent: Flag
  public_listing_consent: Flag
}

export interface EntryRow extends EntryDetails<D1Flag> {
  id: string
  lead_id: string
  checklist: string
  repo_checks: string | null
  on_time: D1Flag
  status: EntryStatus
  reject_reason: RejectReason | null
  reviewer_note: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  revision: number
  submitted_at: string
  updated_at: string
}

export interface EntryMemberRow {
  entry_id: string
  week: WeekId
  participant_id: string
  role: 'lead' | 'member'
  state: 'invited' | 'confirmed' | 'declined' | 'revoked'
}

export interface PassportStamp {
  entry_id: string
  week: WeekId
  stamped_at: string | null
  on_time: boolean
}

export type OwnParticipant = Omit<ParticipantRow, 'clerk_user_id' | 'photo_key'>

export interface MwmAdminData {
  asOf: string
  participants: (Omit<OwnParticipant, 'photo_updated_at'> & { disqualified: number, has_photo: number })[]
  entries: (EntryRow & {
    roster: Pick<EntryMemberRow, 'participant_id' | 'role' | 'state'>[]
    review_due_at: string | null
  })[]
  findings: FindingRow[]
  legacyCounts: { registrations: number, submissions: number }
}

export interface FindingRow {
  id: string
  participant_id: string
  entry_id: string
  reason: Extract<RejectReason, 'copied' | 'spam'>
  created_by: string
  created_at: string
  superseded_at: string | null
  superseded_by: string | null
}

export interface ReviewLogRow {
  id: string
  entry_id: string
  previous_status: EntryStatus
  new_status: EntryStatus
  reviewed_by: string | null
  reject_reason: RejectReason | null
  note: string | null
  created_at: string
}

export type UploadIntentRow = {
  key: string
  participant_id: string
  week: WeekId
  content_type: string
  size: number
  expires_at: string
  consumed_at: string | null
} & ({ entry_id: string, draft_id: null } | { entry_id: null, draft_id: string })
