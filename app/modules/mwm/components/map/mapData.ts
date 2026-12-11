/**
 * Pure helpers for the Community map's list, search and detail card (no Vue, no Nuxt, so
 * `scripts/test-mwm-events.ts` can import them). Everything here works on `PublicEvent`, the
 * allow-listed shape from `toPublicEvent()`: contact fields never reach the map.
 */
import { eventTypeLabel, type PublicEvent } from '../../../../../shared/mwm/events'
import { KERALA_DISTRICTS, type KeralaDistrict } from '../../../../../shared/mwm/places'

const IST = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short',
  hour: 'numeric', minute: '2-digit', hour12: true,
})

function istParts(iso: string) {
  const p: Record<string, string> = {}
  for (const { type, value } of IST.formatToParts(new Date(iso))) p[type] = value
  return {
    day: `${p.weekday} ${p.day} ${p.month}`,
    time: `${p.hour}:${p.minute} ${(p.dayPeriod ?? '').toLowerCase()}`.trim(),
  }
}

/** "Sat 20 Dec · 10:00 am – 5:00 pm" in IST (same wording as `MwmEventCard`). */
export function eventWhen(startsAt: string, endsAt: string): string {
  const a = istParts(startsAt)
  const b = istParts(endsAt)
  return a.day === b.day ? `${a.day} · ${a.time} – ${b.time}` : `${a.day}, ${a.time} – ${b.day}, ${b.time}`
}

/** Short day only, for list rows: "Sat 20 Dec". */
export const eventDay = (startsAt: string) => istParts(startsAt).day

export const districtLabel = (d: KeralaDistrict) => d === 'Elsewhere' ? 'Outside Kerala' : d

const norm = (s: string) => s.toLocaleLowerCase('en').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

/** The text a query is matched against: title, type, district, venue, address (city) and host. */
function haystack(e: PublicEvent) {
  return norm([e.title, eventTypeLabel(e.event_type), districtLabel(e.district), e.venue_name, e.address, e.org_name].join(' · '))
}

/** True when every word of `q` appears in the event's searchable text. An empty query matches all. */
export function matchesEvent(e: PublicEvent, q: string): boolean {
  const words = norm(q).split(' ').filter(Boolean)
  if (!words.length) return true
  const text = haystack(e)
  return words.every(w => text.includes(w))
}

export interface SearchOption {
  id: string
  kind: 'event' | 'district'
  label: string
  detail: string
}

/**
 * Combobox suggestions: districts whose name starts with (or contains) the query first, then events,
 * title matches before other matches, soonest first. At most `limit`.
 */
export function searchOptions(events: readonly PublicEvent[], q: string, limit = 8): SearchOption[] {
  const nq = norm(q)
  if (!nq) return []
  const districts = KERALA_DISTRICTS
    .filter(d => norm(districtLabel(d)).includes(nq))
    .sort((a, b) => Number(!norm(districtLabel(a)).startsWith(nq)) - Number(!norm(districtLabel(b)).startsWith(nq)))
    .map<SearchOption>(d => ({ id: d, kind: 'district', label: districtLabel(d), detail: 'District' }))
  const found = events
    .filter(e => matchesEvent(e, q))
    .sort((a, b) => Number(!norm(a.title).includes(nq)) - Number(!norm(b.title).includes(nq)) || a.starts_at.localeCompare(b.starts_at))
    .map<SearchOption>(e => ({
      id: e.id,
      kind: 'event',
      label: e.title,
      detail: `${eventTypeLabel(e.event_type)} · ${eventDay(e.starts_at)} · ${e.venue_name}, ${districtLabel(e.district)}`,
    }))
  return [...districts.slice(0, 3), ...found].slice(0, limit)
}
