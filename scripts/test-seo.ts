/**
 * SEO helpers (shared/seo): JSON-LD shapes and required fields, no private fields in public output,
 * sitemap publication rule, robots rules, llms.txt structure and FAQ drift. `npm run test:seo`.
 */
import { readFileSync } from 'node:fs'
import { CONTACT_EMAIL, EVENT, SITE_ORIGIN } from '../shared/faire'
import { SITEMAP_PATHS } from '../shared/site-pages'
import { COMMUNITY_PARTNERS } from '../shared/partners'
import { toPublicEvent, type EventRow } from '../shared/mwm/events'
import { DEFAULT_SPRINT, SEALED, toSprint } from '../shared/mwm/schedule'
import {
  breadcrumbList, clampDescription, communityEventList, faireEvent, faqPage, graph, istIso, jsonLd, organization,
  sprintEvent, sprintHowTo, website,
} from '../shared/seo/jsonld'
import { FAIRE_FAQ, sprintFaq } from '../shared/seo/faq'
import { AI_CRAWLERS, robotsTxt } from '../shared/seo/robots'
import { publicSitemapUrls, sitemapXml, staticSitemapUrls } from '../shared/seo/sitemap'
import { llmsFullTxt, llmsTxt } from '../shared/seo/llms'

let failed = 0
function assert(cond: unknown, msg: string) {
  if (!cond) { console.error('FAIL:', msg); failed++ }
  else console.log('PASS:', msg)
}
const has = (node: Record<string, unknown>, keys: string[]) => keys.every(k => node[k] !== undefined && node[k] !== '')
const roundTrip = (node: Record<string, unknown>) => JSON.parse(jsonLd(node)) as Record<string, any>

// Organization / WebSite
const org = roundTrip(organization())
assert(has(org, ['@id', 'name', 'url', 'logo', 'sameAs', 'email']) && org.logo.url.startsWith(SITE_ORIGIN), 'Organization has id, name, url, logo, sameAs, email')
assert(org.email === CONTACT_EMAIL && org.contactPoint.email === CONTACT_EMAIL, 'Organization uses the public contact email only')
assert(has(roundTrip(website()), ['@id', 'name', 'url']), 'WebSite has id, name, url')

// The Faire
const faire = roundTrip(faireEvent())
assert(has(faire, ['name', 'startDate', 'endDate', 'location', 'eventStatus', 'eventAttendanceMode', 'offers', 'organizer', 'image']), 'Faire Event has Google\'s required + recommended fields')
assert(faire.startDate === EVENT.startsAt && faire.endDate === EVENT.endsAt, 'Faire dates come from EVENT')
assert(faire.eventAttendanceMode.endsWith('OfflineEventAttendanceMode') && faire.eventStatus.endsWith('EventScheduled'), 'Faire is a scheduled offline event')
const addr = faire.location.address
assert(addr.streetAddress && addr.postalCode && addr.addressLocality && addr.addressRegion && addr.addressCountry === 'IN', 'venue has a full PostalAddress')
assert(faire.location.geo.latitude === EVENT.latitude && faire.location.geo.longitude === EVENT.longitude, 'venue geo uses EVENT coordinates')
assert(faire.offers.price === 0 && faire.offers.priceCurrency === 'INR' && faire.isAccessibleForFree === true, 'Faire is free (offers price 0 INR)')
assert(faire.contributor.length === COMMUNITY_PARTNERS.length && !('sponsor' in faire) && !('funder' in faire), 'partners are contributors, never sponsor/funder')

// The sprint
const sprint = roundTrip(sprintEvent('d', DEFAULT_SPRINT))
assert(sprint.eventAttendanceMode.endsWith('OnlineEventAttendanceMode') && sprint.location['@type'] === 'VirtualLocation' && sprint.location.url, 'sprint is online with a VirtualLocation')
assert(sprint.subEvent.length === 2 && sprint.subEvent.every((w: any) => w.startDate < w.endDate && w.url && w.location.url), 'every opened week, and no sealed one, is a sub-event with a window and URL')
assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+05:30$/.test(sprint.startDate) && istIso(DEFAULT_SPRINT.weeks[0]!.opens!) === '2026-12-14T00:00:00+05:30', 'sprint dates are IST ISO 8601')
const howTo = roundTrip(sprintHowTo())
assert(howTo.step.length === 4 && howTo.step.every((s: any, i: number) => s.position === i + 1 && s.text), 'HowTo has the four numbered steps')

// FAQ + breadcrumbs
const faq = roundTrip(faqPage(FAIRE_FAQ, '/'))
assert(faq.mainEntity.length === FAIRE_FAQ.length && faq.mainEntity.every((q: any) => q.name && q.acceptedAnswer.text), 'FAQPage has questions with answers')
const visit = readFileSync(new URL('../app/components/home/VisitFaq.vue', import.meta.url), 'utf8')
const landing = readFileSync(new URL('../app/modules/mwm/landing/MwmLanding.vue', import.meta.url), 'utf8')
assert(FAIRE_FAQ.every(({ q }) => visit.includes(q)), 'every Faire FAQ question is shown in VisitFaq.vue')
assert(sprintFaq(DEFAULT_SPRINT).every(({ q }) => landing.includes(q)), 'every Sprint FAQ question is shown in MwmLanding.vue')
const walk = readFileSync(new URL('../app/modules/mwm/px/content.ts', import.meta.url), 'utf8')
assert(sprintFaq(DEFAULT_SPRINT).every(({ q }) => walk.includes(q)), 'every Sprint FAQ question is shown on the 8-bit landing (px/content.ts)')
const crumbs = roundTrip(breadcrumbList([{ name: 'Make with Makey', path: '/makewithmakey' }]))
assert(crumbs.itemListElement.length === 2 && crumbs.itemListElement[0].item === SITE_ORIGIN + '/' && crumbs.itemListElement[1].position === 2, 'BreadcrumbList starts at Home, positions from 1')

// Community events: public fields only
const row: EventRow = {
  id: 'evt_1', org_name: 'Makers Club', org_description: 'A club', org_website: null,
  contact_name: 'Private Person', contact_email: 'private@example.com', contact_phone: '+919999999999',
  title: 'Solder </script> day', description: 'Learn to solder', event_type: 'workshop' as EventRow['event_type'],
  starts_at: '2026-12-20T04:30:00.000Z', ends_at: '2026-12-20T10:30:00.000Z', expected_attendees: 40,
  venue_name: 'Hall', address: 'MG Road', district: 'Ernakulam' as EventRow['district'], maps_url: null,
  status: 'approved', decision_note: 'internal note', decided_by: 'reviewer@example.com', decided_at: null, created_at: '2026-12-01T00:00:00Z',
}
const list = jsonLd(graph(communityEventList([toPublicEvent(row)])))
for (const secret of ['Private Person', 'private@example.com', '+919999999999', 'internal note', 'reviewer@example.com', 'expected_attendees']) {
  assert(!list.includes(secret), `community event JSON-LD leaks no ${secret}`)
}
assert(!list.includes('</script'), 'JSON-LD escapes < so text cannot close the script tag')
const listed = (JSON.parse(list)['@graph'][0].itemListElement[0].item)
assert(listed.location.address.addressRegion === 'Kerala' && listed.location.address.addressCountry === 'IN' && listed.location.name === 'Hall', 'community event location = venue + district + Kerala, IN')
assert(has(listed, ['name', 'startDate', 'endDate', 'location', 'eventStatus', 'eventAttendanceMode', 'organizer']), 'community event has required fields')

// Sitemap: only isEntryPublic() entries and their confirmed makers
const adult = { under18: 0 as const, public_listing_consent: 1 as const, disqualified: 0 as const }
const group = (id: string, status: string, members: any[], consent = 1) => ({
  entry: { id, lead_id: members[0].participant_id, status, public_listing_consent: consent, reviewed_at: '2026-12-22T10:00:00Z', updated_at: '2026-12-22T09:00:00Z' } as any,
  members: members.map(m => ({ entry_id: id, state: 'confirmed', ...adult, ...m })),
})
const urls = publicSitemapUrls([
  group('pub', 'accepted', [{ participant_id: 'a', handle: 'alice' }, { participant_id: 'b', handle: 'bob', state: 'invited', under18: 1 }]),
  group('minor', 'accepted', [{ participant_id: 'c', handle: 'carol' }, { participant_id: 'd', handle: 'dan', under18: 1 }]),
  group('nocon', 'accepted', [{ participant_id: 'e', handle: 'eve' }], 0),
  group('pending', 'pending_review', [{ participant_id: 'f', handle: 'fay' }]),
])
const paths = urls.map(u => u.path)
assert(paths.join() === '/makewithmakey/entry/pub,/makewithmakey/passport/alice', 'sitemap lists only the public entry and its confirmed public maker')
assert(urls.every(u => u.lastmod === '2026-12-22T10:00:00Z'), 'dynamic lastmod is the latest review/update time')
const xml = sitemapXml([...staticSitemapUrls('2026-12-12T00:00:00.000Z'), ...urls])
assert(xml.includes('xmlns:image=') && xml.includes('<image:loc>') && (xml.match(/<url>/g)?.length === SITEMAP_PATHS.length + 2), 'sitemap XML has every URL and the image entries')
assert(!/passport<\/loc>/.test(xml), 'the private passport is never in the sitemap')

// robots
const robots = robotsTxt()
for (const rule of ['Disallow: /admin', 'Disallow: /lab', 'Disallow: /api/', 'Disallow: /makewithmakey/passport$', 'Disallow: /makewithmakey/review', 'Disallow: /__', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`]) {
  assert(robots.includes(rule), `robots.txt has "${rule}"`)
}
assert(robots.split('Disallow: /admin').length - 1 === 2 && AI_CRAWLERS.every(bot => robots.includes(`User-agent: ${bot}\n`)), 'AI crawlers are named and get the same rules')
assert(!/Disallow: \/\s*$/m.test(robots), 'nothing disallows the whole site')

// llms.txt
const llms = llmsTxt(DEFAULT_SPRINT)
assert(llms.startsWith(`# ${EVENT.name}\n\n> `), 'llms.txt opens with an H1 and a blockquote summary')
for (const fact of [EVENT.dateLabel, EVENT.venueLabel, EVENT.admissionLabel, 'Raspberry Pi Pico', 'PCB badge', '/makewithmakey/guide', ...COMMUNITY_PARTNERS.map(p => p.url)]) {
  assert(llms.includes(fact), `llms.txt mentions ${fact}`)
}
assert(/^## /m.test(llms) && /^- \[[^\]]+\]\(https:\/\/[^)]+\): /m.test(llms), 'llms.txt has sections of links with notes')
assert(llmsFullTxt(DEFAULT_SPRINT).includes('## Judging rubric') && llmsFullTxt(DEFAULT_SPRINT).includes(FAIRE_FAQ[0]!.q), 'llms-full.txt adds rubric and FAQs')

// A sealed week says only that it is still to come; once its week is in the public schedule, it is described in full.
const opened = toSprint({ deadline: DEFAULT_SPRINT.deadline.toISOString(), weeks: DEFAULT_SPRINT.weeks.map(({ opens, ...week }) => week.id === 2
  ? { id: 2, title: 'Test week two', short: 'Fixture two', opens: '2026-12-24T03:50:00.000Z', build: { date: '2026-12-29', event: 'Fixture build day', what: 'Made-up details' } }
  : { ...week, opens: opens?.toISOString() ?? null }) })
const [sealedFull, openedFull] = [llmsFullTxt(DEFAULT_SPRINT), llmsFullTxt(opened)]
assert(sealedFull.includes(`Week 2: ${SEALED.toLowerCase()}`) && !/null|undefined|Invalid Date|1970/.test(sealedFull), 'llms-full.txt calls an unopened week "to be revealed"')
assert(['Test week two', '24 December 2026', '29 December 2026', 'Fixture build day'].every(text => openedFull.includes(text) && !sealedFull.includes(text))
  && roundTrip(sprintEvent('d', opened)).subEvent.length === 3, 'an opened week joins llms-full.txt and the sprint event')

// descriptions
assert(clampDescription('a '.repeat(200))!.length <= 160 && clampDescription('short') === 'short' && clampDescription('') === undefined, 'clampDescription keeps descriptions <= 160 chars')

if (failed) { console.error(`\n${failed} failed`); process.exit(1) }
console.log('\nall SEO checks passed')
