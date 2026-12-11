import { EVENT_DECISIONS, isMapsUrl, istLocalToDate, mapsLink, normalizePhone, toPublicEvent, validateEventRequest, type EventRow } from '../shared/mwm/events'
import { DISTRICT_SHAPES, clusterGrid, districtNear, dotInDistrict, parsePoints, pointInPolygon } from '../shared/mwm/districtShapes'
import { eventWhen, matchesEvent, searchOptions } from '../app/modules/mwm/components/map/mapData'
import { KERALA_DISTRICTS } from '../shared/mwm/places'

let failed = 0
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL:', msg)
    failed++
  } else {
    console.log('PASS:', msg)
  }
}

const now = new Date('2026-12-11T06:30:00Z') // 12:00 IST
const good = {
  org_name: 'Kochi Makers',
  org_description: 'A community makerspace.',
  org_website: '',
  contact_name: 'Anu Joseph',
  contact_email: ' Anu@Example.com ',
  contact_phone: '98470 12345',
  title: 'ESP32 build day',
  description: 'Bring a laptop.',
  event_type: 'build_day',
  starts_local: '2026-12-20T10:00',
  ends_local: '2026-12-20T17:00',
  expected_attendees: 30,
  venue_name: 'Kochi Makerspace',
  address: 'MG Road',
  district: 'Ernakulam',
  maps_url: '',
}

// Times: IST wall clock becomes the right UTC instant; impossible dates are refused.
assert(istLocalToDate('2026-12-20T10:00')?.toISOString() === '2026-12-20T04:30:00.000Z', '10:00 IST is 04:30 UTC')
assert(istLocalToDate('2027-02-31T10:00') === null, '31 February is rejected')
assert(istLocalToDate('2026-12-20 10:00') === null, 'wrong shape is rejected')

// Phones normalise to +91 for Indian mobiles; junk is refused.
assert(normalizePhone('98470 12345') === '+919847012345', 'bare mobile gets +91')
assert(normalizePhone('+91-98470-12345') === '+919847012345', '+91 with dashes')
assert(normalizePhone('09847012345') === '+919847012345', 'leading 0')
assert(normalizePhone('+44 7911 123456') === '+447911123456', 'foreign number keeps its code')
assert(normalizePhone('12345') === null && normalizePhone('5847012345') === null, 'short or non-mobile rejected')

// A valid request.
const ok = validateEventRequest(good, now)
assert(ok.ok, 'valid request passes')
if (ok.ok) {
  assert(ok.data.contact_email === 'anu@example.com', 'email trimmed and lowercased')
  assert(ok.data.starts_at === '2026-12-20T04:30:00.000Z' && ok.data.ends_at === '2026-12-20T11:30:00.000Z', 'times stored as UTC ISO')
  assert(ok.data.org_website === null && ok.data.maps_url === null, 'empty optionals become null')
}

// Each rule.
const bad = (patch: Record<string, unknown>, msg: string) => {
  const r = validateEventRequest({ ...good, ...patch }, now)
  assert(!r.ok, msg)
}
bad({ org_name: '' }, 'organisation name required')
bad({ org_description: 'x'.repeat(1001) }, 'organisation description capped')
bad({ contact_email: 'nope' }, 'invalid email rejected')
bad({ contact_phone: '' }, 'phone required')
bad({ event_type: 'party' }, 'unknown event type rejected')
bad({ expected_attendees: 0 }, 'zero attendees rejected')
bad({ expected_attendees: 2.5 }, 'fractional attendees rejected')
bad({ expected_attendees: '30' }, 'attendees must be a number')
bad({ district: 'Chennai' }, 'unknown district rejected')
bad({ starts_local: '2026-12-10T10:00', ends_local: '2026-12-10T12:00' }, 'past event rejected')
bad({ ends_local: '2026-12-20T09:00' }, 'end before start rejected')
bad({ ends_local: '2027-01-20T10:00' }, 'event longer than 14 days rejected')
bad({ starts_local: '2028-01-01T10:00', ends_local: '2028-01-01T12:00' }, 'more than a year ahead rejected')
bad({ org_website: 'http://example.com' }, 'non-https website rejected')
bad({ maps_url: 'https://evil.example/maps' }, 'non-Google maps link rejected')
assert(validateEventRequest({ ...good, maps_url: 'https://maps.app.goo.gl/abc123' }, now).ok, 'maps.app.goo.gl link accepted')

// Maps links.
assert(isMapsUrl('https://www.google.com/maps/place/Kochi') && !isMapsUrl('https://www.google.com/search?q=x'), 'google.com only under /maps')
assert(!isMapsUrl('javascript:alert(1)') && !isMapsUrl('http://maps.google.com/x'), 'scripts and http refused')

const row: EventRow = {
  id: '00000000-0000-4000-8000-000000000000', ...(ok.ok ? ok.data : ({} as never)),
  status: 'approved', decision_note: 'internal', decided_by: 'org@example.com', decided_at: now.toISOString(), created_at: now.toISOString(),
}
const link = mapsLink(row)
assert(link.startsWith('https://www.google.com/maps/search/?api=1&query=') && link.includes('Ernakulam'), 'fallback maps search includes venue and district')
assert(mapsLink({ ...row, maps_url: 'https://maps.app.goo.gl/abc' }) === 'https://maps.app.goo.gl/abc', 'own maps link wins')

// Public shape never carries contact or review fields.
const pub = toPublicEvent(row) as unknown as Record<string, unknown>
for (const key of ['contact_name', 'contact_email', 'contact_phone', 'decision_note', 'decided_by', 'expected_attendees', 'status']) {
  assert(!(key in pub), `public event has no ${key}`)
}
assert(!JSON.stringify(pub).includes('anu@example.com') && !JSON.stringify(pub).includes('9847012345'), 'no contact values leak')

// Decisions.
assert(EVENT_DECISIONS.approved.includes('pending') && !(EVENT_DECISIONS.cancelled as readonly string[]).includes('pending'), 'cancel only from approved')

// Dots land inside their own district and never move.
for (const district of KERALA_DISTRICTS) {
  if (district === 'Elsewhere') {
    assert(dotInDistrict(district, 'abc') === null, 'Elsewhere has no dot')
    continue
  }
  const shape = DISTRICT_SHAPES.find(s => s.name === district)!
  const poly = parsePoints(shape.points)
  let inside = true
  for (let i = 0; i < 200; i++) {
    const p = dotInDistrict(district, `seed-${i}`)
    if (!p || !pointInPolygon(p.x, p.y, poly)) inside = false
  }
  assert(inside, `200 dots inside ${district}`)
  const a = dotInDistrict(district, 'same'), b = dotInDistrict(district, 'same')
  assert(!!a && !!b && a.x === b.x && a.y === b.y, `${district} dot is deterministic`)
}

// Community map: clustering is a pure function of the points and the cell size (never of panning).
{
  const pts = [
    { key: 'a', x: 1, y: 1 }, { key: 'b', x: 2, y: 3 }, { key: 'c', x: 9, y: 9 },
    { key: 'd', x: 25, y: 25 },
  ]
  const big = clusterGrid(pts, 10)
  const ab = big.find(c => c.members.length > 1)
  assert(big.length === 2 && !!ab && ab.members.map(m => m.key).join() === 'a,b,c', 'cell 10: a, b, c group; d stays alone')
  assert(!!ab && Math.abs(ab.x - 4) < 1e-9 && Math.abs(ab.y - 13 / 3) < 1e-9, 'a group sits at its members\' mean')
  assert(big.find(c => c.members.length === 1)?.key === 'd', 'a single keeps its own key')
  assert(clusterGrid(pts, 1).every(c => c.members.length === 1), 'tiny cells: every point alone')
  assert(clusterGrid(pts, 0).length === pts.length, 'no cell size: no grouping')
  assert(JSON.stringify(clusterGrid(pts, 10)) === JSON.stringify(big), 'grouping is deterministic')
  const many = Array.from({ length: 200 }, (_, i) => ({ key: `k${i}`, x: (i * 37) % 278, y: (i * 91) % 580 }))
  const total = clusterGrid(many, 20).reduce((n, c) => n + c.members.length, 0)
  assert(total === 200, '200 points: every point lands in exactly one group')
}

// "Near me": real coordinates to a district, and places outside Kerala to null.
assert(districtNear(9.9312, 76.2673) === 'Ernakulam', 'Kochi is in Ernakulam')
assert(districtNear(8.5241, 76.9366) === 'Thiruvananthapuram', 'Thiruvananthapuram city')
assert(districtNear(11.2588, 75.7804) === 'Kozhikode', 'Kozhikode city')
assert(districtNear(10.0889, 77.0595) === 'Idukki', 'Munnar is in Idukki')
assert(districtNear(12.5, 75.0) === 'Kasaragod', 'Kasaragod')
assert(districtNear(12.9716, 77.5946) === null, 'Bengaluru is outside Kerala')
assert(districtNear(11.0168, 76.9558) === null, 'Coimbatore is outside Kerala')
assert(districtNear(13.0827, 80.2707) === null, 'Chennai is outside Kerala')
assert(districtNear(Number.NaN, 76) === null, 'no position, no district')

// Map search and the detail card read only public fields.
{
  const ev = { ...pub, title: 'ESP32 build day', venue_name: 'Kochi Makerspace', address: 'MG Road', district: 'Ernakulam' as const, starts_at: '2026-12-20T04:30:00.000Z', ends_at: '2026-12-20T11:30:00.000Z' }
  assert(matchesEvent(ev, 'esp32') && matchesEvent(ev, 'kochi  build') && matchesEvent(ev, 'ernakulam') && matchesEvent(ev, 'mg road'), 'search matches title, venue, district and address')
  assert(matchesEvent(ev, 'Build Day') && matchesEvent(ev, ''), 'search matches the type label; empty matches all')
  assert(!matchesEvent(ev, 'thrissur'), 'search misses other districts')
  assert(!matchesEvent(ev, 'anu@example.com') && !matchesEvent(ev, '98470'), 'search never matches contact fields')
  const opts = searchOptions([ev], 'erna')
  assert(opts[0]?.kind === 'district' && opts[0].id === 'Ernakulam' && opts.some(o => o.kind === 'event' && o.id === ev.id), 'suggestions: district first, then the event')
  assert(searchOptions([ev], '   ').length === 0, 'no suggestions for blank text')
  assert(eventWhen(ev.starts_at, ev.ends_at) === 'Sun 20 Dec · 10:00 am – 5:00 pm', 'card time is IST wall clock')
}

if (failed) {
  console.error(`\n${failed} failed`)
  process.exit(1)
}
console.log('\nall event checks passed')
