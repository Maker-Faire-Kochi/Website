/**
 * Make with Makey community events: the request form, the organizer queue and the public list
 * share these types and rules. Caps match the CHECKs in migration 0009_mwm_events.sql.
 * Contact fields (name, email, phone) are private: only `toPublicEvent()` output leaves admin routes.
 */
import { KERALA_DISTRICTS, type KeralaDistrict } from './places'

export const EVENT_TYPES = [
  { value: 'build_day', label: 'Build day' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'meetup', label: 'Meetup' },
  { value: 'talk', label: 'Talk' },
  { value: 'other', label: 'Other' },
] as const
export type EventType = (typeof EVENT_TYPES)[number]['value']

export const EVENT_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export const EVENT_MAX = {
  orgName: 120,
  orgDescription: 1000,
  url: 500,
  contactName: 120,
  email: 254,
  title: 120,
  description: 2000,
  venueName: 200,
  address: 500,
  note: 1000,
  attendees: 10_000,
  /** Longest event, in days. */
  days: 14,
} as const

/** What the browser sends. Times are IST wall-clock `YYYY-MM-DDTHH:MM` from `<input type="datetime-local">`. */
export interface EventRequestInput {
  org_name: string
  org_description: string
  org_website?: string
  contact_name: string
  contact_email: string
  contact_phone: string
  title: string
  description: string
  event_type: EventType
  starts_local: string
  ends_local: string
  expected_attendees: number
  venue_name: string
  address: string
  district: KeralaDistrict
  maps_url?: string
  /** Honeypot: real people leave it empty. */
  website?: string
}

/** One D1 row. Times are UTC ISO strings, so text order is time order. */
export interface EventRow {
  id: string
  org_name: string
  org_description: string
  org_website: string | null
  contact_name: string
  contact_email: string
  contact_phone: string
  title: string
  description: string
  event_type: EventType
  starts_at: string
  ends_at: string
  expected_attendees: number
  venue_name: string
  address: string
  district: KeralaDistrict
  maps_url: string | null
  status: EventStatus
  decision_note: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
}

export type EventInsert = Omit<EventRow, 'id' | 'status' | 'decision_note' | 'decided_by' | 'decided_at' | 'created_at'>

/** The public shape: no contact details, no review fields. */
export interface PublicEvent {
  id: string
  org_name: string
  org_description: string
  org_website: string | null
  title: string
  description: string
  event_type: EventType
  starts_at: string
  ends_at: string
  venue_name: string
  address: string
  district: KeralaDistrict
  maps_link: string
}

/** Anonymous counts for the map: no names, no places finer than a district. */
export interface EventMapPoint {
  /** Seeds the dot's spot inside its district, so it never moves between visits. */
  seed: string
  district: KeralaDistrict
  status: 'pending' | 'approved'
}

export type Result<T> = { ok: true; data: T } | { ok: false; errors: string[] }

const MAPS_HOSTS = new Set(['www.google.com', 'google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl', 'www.google.co.in', 'google.co.in'])
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const localTimeRe = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const districtSet = new Set<string>(KERALA_DISTRICTS)
const typeSet = new Set<string>(EVENT_TYPES.map(t => t.value))

const text = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\0/g, '') : '')
const chars = (s: string) => [...s].length

/** A Google Maps link: https, on a Google Maps host (and path, for the shared google.com hosts). */
export function isMapsUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' || !MAPS_HOSTS.has(u.hostname)) return false
    if (u.hostname === 'maps.app.goo.gl' || u.hostname === 'maps.google.com') return true
    if (u.hostname === 'goo.gl') return u.pathname.startsWith('/maps')
    return u.pathname.startsWith('/maps')
  } catch {
    return false
  }
}

function isHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && u.hostname.includes('.')
  } catch {
    return false
  }
}

/** `+91 98470 12345`, `098470-12345`, `9847012345` → `+919847012345`. Other countries keep their `+code`. */
export function normalizePhone(raw: string): string | null {
  const s = raw.replace(/[\s().-]/g, '')
  if (/^(?:\+?91|0)?[6-9]\d{9}$/.test(s)) return '+91' + s.slice(-10)
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s
  return null
}

/** IST wall-clock `YYYY-MM-DDTHH:MM` → a real instant, or null if it is not a real date. */
export function istLocalToDate(local: string): Date | null {
  const m = localTimeRe.exec(local)
  if (!m) return null
  const date = new Date(`${local}:00+05:30`)
  if (Number.isNaN(date.getTime())) return null
  // Reject roll-overs such as 31 February: the IST fields must read back unchanged.
  const back = new Date(date.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16)
  return back === local ? date : null
}

export function validateEventRequest(raw: Partial<Record<keyof EventRequestInput, unknown>>, now = new Date()): Result<EventInsert> {
  const errors: string[] = []
  const need = (value: string, max: number, label: string) => {
    if (!value) errors.push(`${label} is required`)
    else if (chars(value) > max) errors.push(`${label} is too long`)
  }

  const org_name = text(raw.org_name)
  const org_description = text(raw.org_description)
  const org_website = text(raw.org_website)
  const contact_name = text(raw.contact_name)
  const contact_email = text(raw.contact_email).toLowerCase()
  const phoneRaw = text(raw.contact_phone)
  const title = text(raw.title)
  const description = text(raw.description)
  const event_type = text(raw.event_type)
  const venue_name = text(raw.venue_name)
  const address = text(raw.address)
  const district = text(raw.district)
  const maps_url = text(raw.maps_url)
  const attendees = raw.expected_attendees

  need(org_name, EVENT_MAX.orgName, 'Organisation name')
  need(org_description, EVENT_MAX.orgDescription, 'Organisation description')
  if (org_website && (chars(org_website) > EVENT_MAX.url || !isHttpsUrl(org_website))) errors.push('Enter a valid https website')
  need(contact_name, EVENT_MAX.contactName, 'Contact name')
  if (!contact_email) errors.push('Email is required')
  else if (contact_email.length > EVENT_MAX.email || !emailRe.test(contact_email)) errors.push('Enter a valid email')
  const contact_phone = phoneRaw ? normalizePhone(phoneRaw) : null
  if (!phoneRaw) errors.push('Phone is required')
  else if (!contact_phone) errors.push('Enter a valid phone number')
  need(title, EVENT_MAX.title, 'Event title')
  need(description, EVENT_MAX.description, 'Event description')
  if (!typeSet.has(event_type)) errors.push('Choose an event type')
  if (typeof attendees !== 'number' || !Number.isInteger(attendees) || attendees < 1 || attendees > EVENT_MAX.attendees) {
    errors.push('Expected attendees must be a whole number from 1 to 10,000')
  }
  need(venue_name, EVENT_MAX.venueName, 'Venue name')
  need(address, EVENT_MAX.address, 'Address')
  if (!districtSet.has(district)) errors.push('Choose a district')
  if (maps_url && (chars(maps_url) > EVENT_MAX.url || !isMapsUrl(maps_url))) errors.push('Paste a Google Maps link, or leave it empty')

  const start = istLocalToDate(text(raw.starts_local))
  const end = istLocalToDate(text(raw.ends_local))
  if (!start) errors.push('Enter a valid start date and time')
  if (!end) errors.push('Enter a valid end date and time')
  if (start && end) {
    if (start.getTime() <= now.getTime()) errors.push('The event must start in the future')
    if (start.getTime() > now.getTime() + 366 * 86_400_000) errors.push('The event must start within a year')
    if (end.getTime() <= start.getTime()) errors.push('The event must end after it starts')
    else if (end.getTime() - start.getTime() > EVENT_MAX.days * 86_400_000) errors.push(`An event can last at most ${EVENT_MAX.days} days`)
  }

  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      org_name, org_description, org_website: org_website || null,
      contact_name, contact_email, contact_phone: contact_phone!,
      title, description, event_type: event_type as EventType,
      starts_at: start!.toISOString(), ends_at: end!.toISOString(),
      expected_attendees: attendees as number,
      venue_name, address, district: district as KeralaDistrict, maps_url: maps_url || null,
    },
  }
}

/** The submitter's own link if they gave one, else a Maps search for the venue and address (no API key). */
export function mapsLink(event: Pick<EventRow, 'maps_url' | 'venue_name' | 'address' | 'district'>): string {
  if (event.maps_url && isMapsUrl(event.maps_url)) return event.maps_url
  const place = event.district === 'Elsewhere' ? '' : `, ${event.district}, Kerala`
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${event.venue_name}, ${event.address}${place}`)
}

/** Allow-list: a new column stays private until it is added here. */
export function toPublicEvent(row: EventRow): PublicEvent {
  return {
    id: row.id,
    org_name: row.org_name,
    org_description: row.org_description,
    org_website: row.org_website,
    title: row.title,
    description: row.description,
    event_type: row.event_type,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    venue_name: row.venue_name,
    address: row.address,
    district: row.district,
    maps_link: mapsLink(row),
  }
}

export function eventTypeLabel(type: EventType): string {
  return EVENT_TYPES.find(t => t.value === type)?.label ?? 'Event'
}

/** Organizer decisions and the statuses each may start from. */
export const EVENT_DECISIONS = {
  approved: ['pending', 'rejected'],
  rejected: ['pending'],
  cancelled: ['approved'],
} as const satisfies Record<Exclude<EventStatus, 'pending'>, readonly EventStatus[]>
export type EventDecision = keyof typeof EVENT_DECISIONS
